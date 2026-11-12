import { demoStore } from "@/server/store";
import { getOrderPaymentLedger, paymentProvider } from "@/server/payments";
import { createPaymentLedger } from "@/server/payments/ledger";
import type { RepositoryClient } from "@/server/repository/types";
import { recordDisputeOutcome } from "@/server/sellerTrust";
import { transition, type TransitionActor } from "@/domain/orderStateMachine";
import { canViewOrder } from "@/server/orderAccess";
import { formatDate } from "@/lib/format";
import { DISPUTE_EVIDENCE_DISCLAIMER } from "@/lib/disputeText";
import type {
  Dispute,
  DisputeDecision,
  DisputeDecisionProgress,
  DisputeEvidenceItem,
  DisputeOutcome,
  Order,
  OrderStatus,
  User,
} from "@/types";

export const DISPUTE_RESPONSE_WINDOW_DAYS = 7;

export { DISPUTE_EVIDENCE_DISCLAIMER };

class DisputeOperationAbort extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly guard?: string,
  ) {
    super(message);
  }
}

export async function getDispute(id: string): Promise<Dispute | null> {
  return await demoStore.getDispute(id);
}

export async function getDisputesByOrderId(orderId: string): Promise<Dispute[]> {
  return await demoStore.getDisputesByOrderId(orderId);
}

export async function getDisputesForUser(user: User): Promise<Dispute[]> {
  const orders = (await demoStore.getOrders()).filter(
    (order) =>
      user.role === "reviewer" ||
      order.buyerId === user.id ||
      order.sellerId === user.id,
  );
  const visibleOrderIds = new Set(orders.map((order) => order.id));
  const disputes = await demoStore.getDisputes();

  return disputes.filter((dispute) => visibleOrderIds.has(dispute.orderId));
}

export async function isDisputeVisible(orderId: string, user: User): Promise<boolean> {
  const order = await demoStore.getOrder(orderId);

  if (!order) {
    return false;
  }

  return canViewOrder(order, user);
}

export async function getHeldKobo(orderId: string): Promise<number> {
  return (await getOrderPaymentLedger(orderId)).summary.heldKobo;
}

export async function getResponderId(
  dispute: Dispute,
  store: RepositoryClient = demoStore,
): Promise<string> {
  const order = await store.getOrder(dispute.orderId);

  if (!order) {
    return dispute.raisedBy;
  }

  return dispute.raisedBy === order.buyerId ? order.sellerId : order.buyerId;
}

export async function hasResponderEvidence(
  dispute: Dispute,
  store: RepositoryClient = demoStore,
): Promise<boolean> {
  const responderId = await getResponderId(dispute, store);

  return dispute.evidence.some((item) => item.submittedBy === responderId);
}

export async function canReviewerDecide(
  dispute: Dispute,
  reviewerId: string,
  now: string,
  store: RepositoryClient = demoStore,
): Promise<boolean> {
  if (dispute.status !== "under_review") {
    return false;
  }

  if (dispute.assignedReviewerId !== reviewerId) {
    return false;
  }

  if (await hasResponderEvidence(dispute, store)) {
    return true;
  }

  const deadline = Date.parse(dispute.responseDeadlineAt);
  const nowMs = Date.parse(now);

  return Number.isFinite(deadline) && Number.isFinite(nowMs) && nowMs > deadline;
}

export type OpenDisputeResult =
  | { ok: true; dispute: Dispute; order: Order }
  | { ok: false; code: string; message: string; guard?: string };

export async function openDispute({
  orderId,
  actor,
  reasonCategory,
  description,
  now,
}: {
  orderId: string;
  actor: TransitionActor;
  reasonCategory: string;
  description: string;
  now: string;
}): Promise<OpenDisputeResult> {
  const order = await demoStore.getOrder(orderId);

  if (!order) {
    return { ok: false, code: "ORDER_NOT_FOUND", message: "Order not found." };
  }

  const existingDisputes = await demoStore.getDisputesByOrderId(orderId);
  const hasOpenDispute = existingDisputes.some(
    (dispute) =>
      dispute.status === "open" || dispute.status === "under_review",
  );

  if (hasOpenDispute) {
    return {
      ok: false,
      code: "DISPUTE_ALREADY_OPEN",
      message: `Cannot open a dispute on order ${order.reference}: an open dispute already exists. Withdraw it or wait for the reviewer's decision.`,
    };
  }

  const preview = transition(
    order,
    { type: "open_dispute", reasonCategory, description },
    actor,
    now,
  );

  if (!preview.ok) {
    return {
      ok: false,
      code: preview.error.code,
      message: preview.error.message,
      guard: preview.error.guard,
    };
  }

  try {
    return await demoStore.transaction(async (tx) => {
      const currentOrder = await tx.getOrder(orderId);

      if (!currentOrder) {
        throw new DisputeOperationAbort(
          "ORDER_NOT_FOUND",
          "Order not found.",
        );
      }

      const currentDisputes = await tx.getDisputesByOrderId(orderId);

      if (
        currentDisputes.some(
          (dispute) =>
            dispute.status === "open" || dispute.status === "under_review",
        )
      ) {
        throw new DisputeOperationAbort(
          "DISPUTE_ALREADY_OPEN",
          `Cannot open a dispute on order ${order.reference}: an open dispute already exists. Withdraw it or wait for the reviewer's decision.`,
        );
      }

      if (currentDisputes.length >= 3) {
        throw new DisputeOperationAbort(
          "DISPUTE_LIMIT_REACHED",
          "No more disputes can be opened on this order (3 of 3 used). Disputes that were withdrawn count toward this limit.",
        );
      }

      const result = transition(
        currentOrder,
        { type: "open_dispute", reasonCategory, description },
        actor,
        now,
      );

      if (!result.ok) {
        throw new DisputeOperationAbort(
          result.error.code,
          result.error.message,
          result.error.guard,
        );
      }

      const disputeId =
        currentDisputes.length === 0
          ? `dis_${orderId}`
          : `dis_${orderId}_${currentDisputes.length + 1}`;
      const dispute: Dispute = {
        id: disputeId,
        orderId: currentOrder.id,
        milestoneId: null,
        raisedBy: actor.id,
        assignedReviewerId: null,
        reasonCategory: reasonCategory as Dispute["reasonCategory"],
        description,
        status: "open",
        responseDeadlineAt: new Date(
          Date.parse(now) + DISPUTE_RESPONSE_WINDOW_DAYS * 24 * 60 * 60 * 1000,
        ).toISOString(),
        heldAtOpeningKobo: (
          await createPaymentLedger(tx).getSummary(currentOrder.id)
        ).heldKobo,
        evidence: [],
        decision: null,
        outcome: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
        resolvedAt: null,
      };

      const savedDispute = await tx.createDispute(dispute);
      const savedOrder = await tx.updateOrder(result.order, currentOrder.version);

      return { ok: true as const, dispute: savedDispute, order: savedOrder };
    });
  } catch (error) {
    if (error instanceof DisputeOperationAbort) {
      return {
        ok: false,
        code: error.code,
        message: error.message,
        guard: error.guard,
      };
    }

    return {
      ok: false,
      code: "DISPUTE_SAVE_FAILED",
      message:
        "The dispute and the order change could not be saved together. Nothing was saved; retry opening the dispute.",
    };
  }
}

export type SubmitEvidenceResult =
  | { ok: true; dispute: Dispute; disclaimer: string }
  | { ok: false; code: string; message: string };

export async function submitDisputeEvidence({
  disputeId,
  actor,
  description,
  url,
  now,
}: {
  disputeId: string;
  actor: TransitionActor;
  description: string;
  url: string | null;
  now: string;
}): Promise<SubmitEvidenceResult> {
  const dispute = await demoStore.getDispute(disputeId);

  if (!dispute) {
    return { ok: false, code: "DISPUTE_NOT_FOUND", message: "Dispute not found." };
  }

  const order = await demoStore.getOrder(dispute.orderId);
  const actorIsParty =
    !!order && (order.buyerId === actor.id || order.sellerId === actor.id);

  if (!actorIsParty) {
    return {
      ok: false,
      code: "ACTOR_NOT_PARTY",
      message: "Only the parties to this order can submit dispute evidence.",
    };
  }

  if (
    dispute.status === "resolved_buyer" ||
    dispute.status === "resolved_seller" ||
    dispute.status === "resolved_split" ||
    dispute.status === "withdrawn"
  ) {
    return {
      ok: false,
      code: "DISPUTE_CLOSED",
      message: "This dispute was already resolved, so no more evidence can be submitted.",
    };
  }

  const trimmed = description.trim();

  if (trimmed.length === 0) {
    return { ok: false, code: "DISPUTE_DESCRIPTION_REQUIRED", message: "Dispute evidence requires a written description." };
  }

  if (trimmed.length > 2000) {
    return { ok: false, code: "DISPUTE_DESCRIPTION_TOO_LONG", message: "Dispute evidence must be 2000 characters or fewer." };
  }

  const evidence: DisputeEvidenceItem = {
    id: `evi_${dispute.id}_${dispute.evidence.length + 1}`,
    disputeId: dispute.id,
    orderId: dispute.orderId,
    milestoneId: dispute.milestoneId,
    submittedBy: actor.id,
    submittedByRole: actor.role,
    description: trimmed,
    url: url && /^https?:\/\/\S+$/.test(url) ? url : null,
    isClaim: true,
    createdAt: now,
  };

  const updatedDispute: Dispute = {
    ...dispute,
    evidence: [...dispute.evidence, evidence],
    updatedAt: now,
  };

  const saved = await demoStore.updateDispute(updatedDispute, dispute.version);

  return {
    ok: true,
    dispute: saved,
    disclaimer: DISPUTE_EVIDENCE_DISCLAIMER,
  };
}

export type TakeDisputeResult =
  | { ok: true; dispute: Dispute }
  | { ok: false; code: string; message: string };

export async function takeDisputeCase({
  disputeId,
  reviewerId,
  now,
}: {
  disputeId: string;
  reviewerId: string;
  now: string;
}): Promise<TakeDisputeResult> {
  const dispute = await demoStore.getDispute(disputeId);

  if (!dispute) {
    return { ok: false, code: "DISPUTE_NOT_FOUND", message: "Dispute not found." };
  }

  if (dispute.status !== "open") {
    return { ok: false, code: "DISPUTE_NOT_OPEN", message: "Only an open dispute can be taken for review." };
  }

  try {
    const saved = await demoStore.transaction(async (tx) => {
      const currentDispute = await tx.getDispute(disputeId);

      if (!currentDispute) {
        throw new DisputeOperationAbort(
          "DISPUTE_NOT_FOUND",
          "Dispute not found.",
        );
      }

      if (currentDispute.status !== "open") {
        throw new DisputeOperationAbort(
          "DISPUTE_NOT_OPEN",
          "Only an open dispute can be taken for review.",
        );
      }

      const order = await tx.getOrder(currentDispute.orderId);

      if (!order) {
        throw new DisputeOperationAbort(
          "ORDER_NOT_FOUND",
          "Order not found.",
        );
      }

      const updatedDispute: Dispute = {
        ...currentDispute,
        status: "under_review",
        assignedReviewerId: reviewerId,
        updatedAt: now,
      };
      const savedDispute = await tx.updateDispute(
        updatedDispute,
        currentDispute.version,
      );
      const auditEntry = {
        id: `aud_${currentDispute.orderId}_disputed_${now}`,
        orderId: currentDispute.orderId,
        actorId: reviewerId,
        actorRole: "reviewer" as const,
        action: "dispute.taken" as const,
        event: "take_dispute_case" as const,
        description: `Reviewer ${reviewerId} took dispute ${disputeId} for review.`,
        milestoneId: currentDispute.milestoneId,
        fromStatus: "disputed" as OrderStatus,
        toStatus: "disputed" as OrderStatus,
        createdAt: now,
      };
      const updatedOrder = {
        ...order,
        auditLog: [...(order.auditLog ?? []), auditEntry],
      };

      await tx.updateOrder(updatedOrder, order.version);

      return savedDispute;
    });

    return { ok: true, dispute: saved };
  } catch (error) {
    if (error instanceof DisputeOperationAbort) {
      return { ok: false, code: error.code, message: error.message };
    }

    return {
      ok: false,
      code: "DISPUTE_SAVE_FAILED",
      message:
        "The dispute and its order audit entry could not be saved together. Nothing was saved; retry taking the case.",
    };
  }
}

export type DecideDisputeResult =
  | { ok: true; dispute: Dispute; order: Order }
  | { ok: false; code: string; message: string; guard?: string };

function isDisputeDecided(dispute: Dispute): boolean {
  return (
    dispute.decision !== null ||
    dispute.status === "resolved_buyer" ||
    dispute.status === "resolved_seller" ||
    dispute.status === "resolved_split" ||
    dispute.status === "withdrawn"
  );
}

function decisionOutcome(action: "release" | "refund" | "split"): DisputeOutcome {
  return action === "release"
    ? "seller_upheld"
    : action === "refund"
      ? "buyer_upheld"
      : "split";
}

function decisionStatus(
  action: "release" | "refund" | "split",
): Dispute["status"] {
  return action === "refund"
    ? "resolved_buyer"
    : action === "release"
      ? "resolved_seller"
      : "resolved_split";
}

function sameStartedDecision(
  progress: DisputeDecisionProgress,
  input: {
    reviewerId: string;
    outcome: DisputeOutcome;
    amountKobo: number;
    releaseKobo: number | null;
    refundKobo: number | null;
    explanation: string;
  },
): boolean {
  return (
    progress.reviewerId === input.reviewerId &&
    progress.outcome === input.outcome &&
    progress.amountKobo === input.amountKobo &&
    progress.releaseKobo === input.releaseKobo &&
    progress.refundKobo === input.refundKobo &&
    progress.explanation === input.explanation
  );
}

export async function decideDispute({
  disputeId,
  reviewerId,
  action,
  amountKobo,
  releaseKobo,
  refundKobo,
  explanation,
  now,
}: {
  disputeId: string;
  reviewerId: string;
  action: "release" | "refund" | "split";
  amountKobo: number;
  releaseKobo?: number | null;
  refundKobo?: number | null;
  explanation: string;
  now: string;
}): Promise<DecideDisputeResult> {
  try {
    return await demoStore.transaction(async (tx) => {
      const dispute = await tx.getDispute(disputeId);

      if (!dispute) {
        throw new DisputeOperationAbort(
          "DISPUTE_NOT_FOUND",
          "Dispute not found.",
        );
      }

      if (isDisputeDecided(dispute)) {
        const decidedAt =
          dispute.decision?.decidedAt ?? dispute.resolvedAt ?? dispute.createdAt;

        throw new DisputeOperationAbort(
          "DISPUTE_ALREADY_DECIDED",
          `This dispute was already decided on ${formatDate(decidedAt)}. Decisions are final.`,
        );
      }

      if (dispute.status !== "under_review") {
        throw new DisputeOperationAbort(
          "DISPUTE_NOT_UNDER_REVIEW",
          "Only a dispute under review can be decided.",
        );
      }

      if (dispute.assignedReviewerId !== reviewerId) {
        throw new DisputeOperationAbort(
          "DISPUTE_REVIEWER_MISMATCH",
          "Only the reviewer assigned to this dispute can decide.",
        );
      }

      const order = await tx.getOrder(dispute.orderId);

      if (!order) {
        throw new DisputeOperationAbort(
          "ORDER_NOT_FOUND",
          "Order not found.",
        );
      }

      if (order.buyerId === reviewerId || order.sellerId === reviewerId) {
        throw new DisputeOperationAbort(
          "ACTOR_NOT_PARTY",
          "A buyer or seller on this order cannot decide their own dispute.",
        );
      }

      if (!(await canReviewerDecide(dispute, reviewerId, now, tx))) {
        throw new DisputeOperationAbort(
          "DISPUTE_RESPONSE_DEADLINE_PENDING",
          "The other party must submit evidence or the response deadline must pass before a decision can be made.",
        );
      }

      const trimmedExplanation = explanation.trim();

      if (trimmedExplanation.length === 0) {
        throw new DisputeOperationAbort(
          "DISPUTE_EXPLANATION_REQUIRED",
          "A written decision explanation is required (1 to 2000 characters).",
        );
      }

      if (trimmedExplanation.length > 2000) {
        throw new DisputeOperationAbort(
          "DISPUTE_EXPLANATION_TOO_LONG",
          `The decision explanation must be 2000 characters or fewer; this one is ${trimmedExplanation.length}.`,
        );
      }

      const outcome = decisionOutcome(action);
      let progress = dispute.pendingDecision ?? null;

      if (progress) {
        const requestedReleaseKobo =
          action === "release"
            ? amountKobo
            : action === "split"
              ? (releaseKobo ?? null)
              : null;
        const requestedRefundKobo =
          action === "refund"
            ? amountKobo
            : action === "split"
              ? (refundKobo ?? null)
              : null;

        if (
          !sameStartedDecision(progress, {
            reviewerId,
            outcome,
            amountKobo,
            releaseKobo: requestedReleaseKobo,
            refundKobo: requestedRefundKobo,
            explanation: trimmedExplanation,
          })
        ) {
          throw new DisputeOperationAbort(
            "DISPUTE_DECISION_IN_PROGRESS",
            "A different decision for this dispute is already in progress. Retry the original decision or contact support.",
          );
        }
      } else {
        if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
          throw new DisputeOperationAbort(
            "DISPUTE_AMOUNT_MISMATCH",
            "Decision amounts must be positive whole kobo.",
          );
        }

        const heldKobo = (
          await createPaymentLedger(tx).getSummary(dispute.orderId)
        ).heldKobo;

        if (action === "split") {
          const releaseValue = releaseKobo as number;
          const refundValue = refundKobo as number;

          if (
            !Number.isSafeInteger(releaseValue) ||
            !Number.isSafeInteger(refundValue) ||
            releaseValue < 0 ||
            refundValue < 0
          ) {
            throw new DisputeOperationAbort(
              "DISPUTE_AMOUNT_MISMATCH",
              "A split requires whole-kobo release and refund amounts.",
            );
          }

          if (releaseValue + refundValue !== heldKobo) {
            throw new DisputeOperationAbort(
              "DISPUTE_AMOUNT_MISMATCH",
              `The split must add up to the held balance of ${heldKobo} kobo; release plus refund was ${releaseValue + refundValue} kobo.`,
            );
          }
        } else if (amountKobo !== heldKobo) {
          throw new DisputeOperationAbort(
            "DISPUTE_AMOUNT_MISMATCH",
            `This dispute holds ${heldKobo} kobo, not ${amountKobo} kobo.`,
          );
        }

        const releaseAmount =
          action === "release"
            ? amountKobo
            : action === "split"
              ? (releaseKobo as number)
              : null;
        const refundAmount =
          action === "refund"
            ? amountKobo
            : action === "split"
              ? (refundKobo as number)
              : null;

        progress = {
          outcome,
          amountKobo,
          releaseKobo: releaseAmount,
          refundKobo: refundAmount,
          explanation: trimmedExplanation,
          reviewerId,
          startedAt: now,
          releaseLeg:
            releaseAmount !== null && releaseAmount > 0
              ? {
                  reference: `pay_dispute_${disputeId}_release`,
                  idempotencyKey: `dispute:${disputeId}:release`,
                  amountKobo: releaseAmount,
                  done: false,
                }
              : null,
          refundLeg:
            refundAmount !== null && refundAmount > 0
              ? {
                  reference: `pay_refund_${disputeId}`,
                  idempotencyKey: `dispute:${disputeId}:refund`,
                  amountKobo: refundAmount,
                  done: false,
                }
              : null,
        };
      }

      let currentDispute = await tx.updateDispute(
        {
          ...dispute,
          pendingDecision: progress,
        },
        dispute.version,
      );

      if (progress.releaseLeg && !progress.releaseLeg.done) {
        const leg = progress.releaseLeg;
        const release = await paymentProvider.releaseDisputeFunds({
          disputeId,
          reviewerId,
          amountKobo: leg.amountKobo,
          reference: leg.reference,
          idempotencyKey: leg.idempotencyKey,
          allowPartial: action === "split",
          store: tx,
        });

        if (!release.ok) {
          throw new DisputeOperationAbort(release.code, release.message);
        }

        progress = { ...progress, releaseLeg: { ...leg, done: true } };
        currentDispute = await tx.updateDispute(
          {
            ...currentDispute,
            pendingDecision: progress,
          },
          currentDispute.version,
        );
      }

      if (progress.refundLeg && !progress.refundLeg.done) {
        const leg = progress.refundLeg;
        const refund = await paymentProvider.refundDispute({
          disputeId,
          reviewerId,
          amountKobo: leg.amountKobo,
          reason: progress.explanation,
          reference: leg.reference,
          idempotencyKey: leg.idempotencyKey,
          allowPartial: action === "split",
          store: tx,
        });

        if (!refund.ok) {
          throw new DisputeOperationAbort(refund.code, refund.message);
        }

        progress = { ...progress, refundLeg: { ...leg, done: true } };
        currentDispute = await tx.updateDispute(
          {
            ...currentDispute,
            pendingDecision: progress,
          },
          currentDispute.version,
        );
      }

      const event =
        action === "release"
          ? ({ type: "resolve_dispute_release" as const, amountKobo })
          : action === "refund"
            ? ({ type: "resolve_dispute_refund" as const, amountKobo })
            : ({
                type: "resolve_dispute_split" as const,
                amountKobo,
                releaseKobo: releaseKobo ?? 0,
                refundKobo: refundKobo ?? 0,
              });

      let finalOrder = order;

      if (order.status === "disputed") {
        const result = transition(
          order,
          event,
          { id: reviewerId, role: "reviewer" },
          now,
        );

        if (!result.ok) {
          throw new DisputeOperationAbort(
            result.error.code,
            result.error.message,
            result.error.guard,
          );
        }

        finalOrder = result.order;
      } else {
        const expectedStatus = action === "refund" ? "cancelled" : "completed";

        if (order.status !== expectedStatus) {
          throw new DisputeOperationAbort(
            "INVALID_TRANSITION",
            `Cannot save this decision because order ${order.reference} is "${order.status}".`,
          );
        }
      }

      const savedOrder = await tx.updateOrder(finalOrder, order.version);
      const decision: DisputeDecision = {
        outcome,
        amountKobo: progress.amountKobo,
        releaseKobo: progress.releaseKobo,
        refundKobo: progress.refundKobo,
        explanation: progress.explanation,
        reviewerId: progress.reviewerId,
        decidedAt: progress.startedAt,
        idempotencyKey: `dispute:${disputeId}:${action}`,
      };

      const savedDispute = await tx.updateDispute(
        {
          ...currentDispute,
          status: decisionStatus(action),
          decision,
          outcome,
          updatedAt: now,
          resolvedAt: progress.startedAt,
          pendingDecision: null,
        },
        currentDispute.version,
      );

      await recordDisputeOutcome(tx, savedDispute, now);

      return { ok: true as const, dispute: savedDispute, order: savedOrder };
    });
  } catch (error) {
    if (error instanceof DisputeOperationAbort) {
      return {
        ok: false,
        code: error.code,
        message: error.message,
        guard: error.guard,
      };
    }

    return {
      ok: false,
      code: "DISPUTE_SAVE_FAILED",
      message:
        "The decision could not be saved. Nothing was saved; retry the decision.",
    };
  }
}

export async function withdrawDispute({
  disputeId,
  actorId,
  now,
}: {
  disputeId: string;
  actorId: string;
  now: string;
}): Promise<
  | { ok: true; dispute: Dispute; order: Order }
  | { ok: false; code: string; message: string; guard?: string }
> {
  const dispute = await demoStore.getDispute(disputeId);

  if (!dispute) {
    return { ok: false, code: "DISPUTE_NOT_FOUND", message: "Dispute not found." };
  }

  if (dispute.pendingDecision) {
    return {
      ok: false,
      code: "DISPUTE_DECISION_IN_PROGRESS",
      message:
        "A decision for this dispute is already in progress, so it cannot be withdrawn. Finish the decision instead.",
    };
  }

  const order = await demoStore.getOrder(dispute.orderId);

  if (!order) {
    return { ok: false, code: "ORDER_NOT_FOUND", message: "Order not found." };
  }

  const role: "buyer" | "seller" = order.buyerId === actorId ? "buyer" : "seller";
  const preview = transition(
    order,
    { type: "withdraw_dispute" },
    { id: actorId, role },
    now,
  );

  if (!preview.ok) {
    return { ok: false, code: preview.error.code, message: preview.error.message, guard: preview.error.guard };
  }

  try {
    return await demoStore.transaction(async (tx) => {
      const currentDispute = await tx.getDispute(disputeId);

      if (!currentDispute) {
        throw new DisputeOperationAbort(
          "DISPUTE_NOT_FOUND",
          "Dispute not found.",
        );
      }

      if (currentDispute.pendingDecision) {
        throw new DisputeOperationAbort(
          "DISPUTE_DECISION_IN_PROGRESS",
          "A decision for this dispute is already in progress, so it cannot be withdrawn. Finish the decision instead.",
        );
      }

      const currentOrder = await tx.getOrder(currentDispute.orderId);

      if (!currentOrder) {
        throw new DisputeOperationAbort(
          "ORDER_NOT_FOUND",
          "Order not found.",
        );
      }

      const currentRole: "buyer" | "seller" =
        currentOrder.buyerId === actorId ? "buyer" : "seller";
      const result = transition(
        currentOrder,
        { type: "withdraw_dispute" },
        { id: actorId, role: currentRole },
        now,
      );

      if (!result.ok) {
        throw new DisputeOperationAbort(
          result.error.code,
          result.error.message,
          result.error.guard,
        );
      }

      const updatedDispute: Dispute = {
        ...currentDispute,
        status: "withdrawn",
        outcome: "withdrawn",
        decision: {
          outcome: "withdrawn",
          amountKobo: 0,
          releaseKobo: 0,
          refundKobo: 0,
          explanation: "The dispute was withdrawn before a decision.",
          reviewerId: currentDispute.assignedReviewerId ?? currentDispute.raisedBy,
          decidedAt: now,
          idempotencyKey: `dispute:${disputeId}:withdrawn`,
        },
        updatedAt: now,
        resolvedAt: now,
      };

      const savedDispute = await tx.updateDispute(
        updatedDispute,
        currentDispute.version,
      );
      const savedOrder = await tx.updateOrder(result.order, currentOrder.version);

      await recordDisputeOutcome(tx, savedDispute, now);

      return { ok: true as const, dispute: savedDispute, order: savedOrder };
    });
  } catch (error) {
    if (error instanceof DisputeOperationAbort) {
      return {
        ok: false,
        code: error.code,
        message: error.message,
        guard: error.guard,
      };
    }

    return {
      ok: false,
      code: "DISPUTE_SAVE_FAILED",
      message:
        "The withdrawal, order change and seller trust event could not be saved together. Nothing was saved; retry the withdrawal.",
    };
  }
}
