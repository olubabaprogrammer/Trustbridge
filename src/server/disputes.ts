import { demoStore } from "@/server/store";
import { getOrderPaymentLedger } from "@/server/payments";
import { transition, type TransitionActor } from "@/domain/orderStateMachine";
import { canViewOrder } from "@/server/orderAccess";
import type {
  Dispute,
  DisputeEvidenceItem,
  DisputeOutcome,
  Order,
  OrderStatus,
  User,
} from "@/types";

export const DISPUTE_RESPONSE_WINDOW_DAYS = 7;

export const DISPUTE_EVIDENCE_DISCLAIMER =
  "Evidence is a claim by the person who submitted it, not proof.";

export function getDispute(id: string): Dispute | null {
  return demoStore.getDispute(id);
}

export function getDisputesByOrderId(orderId: string): Dispute[] {
  return demoStore.getDisputesByOrderId(orderId);
}

export function getDisputesForUser(user: User): Dispute[] {
  const orders = demoStore
    .getOrders()
    .filter(
      (order) =>
        user.role === "reviewer" ||
        order.buyerId === user.id ||
        order.sellerId === user.id,
    );

  const visibleOrderIds = new Set(
    orders
      .map((order) => order.id)
      .filter((id) => demoStore.getOrder(id) !== null),
  );

  return demoStore
    .getDisputes()
    .filter((dispute) => visibleOrderIds.has(dispute.orderId));
}

export function isDisputeVisible(orderId: string, user: User): boolean {
  const order = demoStore.getOrder(orderId);

  if (!order) {
    return false;
  }

  return canViewOrder(order, user);
}

export function getHeldKobo(orderId: string): number {
  return getOrderPaymentLedger(orderId).summary.heldKobo;
}

export function getResponderId(dispute: Dispute): string {
  const order = demoStore.getOrder(dispute.orderId);

  if (!order) {
    return dispute.raisedBy;
  }

  return dispute.raisedBy === order.buyerId ? order.sellerId : order.buyerId;
}

export function hasResponderEvidence(dispute: Dispute): boolean {
  const responderId = getResponderId(dispute);

  return dispute.evidence.some((item) => item.submittedBy === responderId);
}

export function canReviewerDecide(
  dispute: Dispute,
  reviewerId: string,
  now: string,
): boolean {
  if (dispute.status !== "under_review") {
    return false;
  }

  if (dispute.assignedReviewerId !== reviewerId) {
    return false;
  }

  if (hasResponderEvidence(dispute)) {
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
  const order = demoStore.getOrder(orderId);

  if (!order) {
    return { ok: false, code: "ORDER_NOT_FOUND", message: "Order not found." };
  }

  const existingDisputes = demoStore.getDisputesByOrderId(orderId);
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

  const result = transition(
    order,
    { type: "open_dispute", reasonCategory, description },
    actor,
    now,
  );

  if (!result.ok) {
    return {
      ok: false,
      code: result.error.code,
      message: result.error.message,
      guard: result.error.guard,
    };
  }

  const existing = demoStore.getDisputesByOrderId(orderId);
  if (existing.length >= 3) {
    return {
      ok: false,
      code: "DISPUTE_LIMIT_REACHED",
      message:
        "No more disputes can be opened on this order (3 of 3 used). Disputes that were withdrawn count toward this limit.",
    };
  }

  const disputeId =
    existing.length === 0
      ? `dis_${orderId}`
      : `dis_${orderId}_${existing.length + 1}`;
  const dispute: Dispute = {
    id: disputeId,
    orderId: order.id,
    milestoneId: null,
    raisedBy: actor.id,
    assignedReviewerId: null,
    reasonCategory: reasonCategory as Dispute["reasonCategory"],
    description,
    status: "open",
    responseDeadlineAt: new Date(
      Date.parse(now) + DISPUTE_RESPONSE_WINDOW_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString(),
    heldAtOpeningKobo: getHeldKobo(order.id),
    evidence: [],
    decision: null,
    outcome: null,
    createdAt: now,
    resolvedAt: null,
  };

  const savedDispute = demoStore.createDispute(dispute);
  demoStore.updateOrder(result.order);

  return { ok: true, dispute: savedDispute, order: result.order };
}

export type SubmitEvidenceResult =
  | { ok: true; dispute: Dispute; disclaimer: string }
  | { ok: false; code: string; message: string };

export function submitDisputeEvidence({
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
}): SubmitEvidenceResult {
  const dispute = demoStore.getDispute(disputeId);

  if (!dispute) {
    return { ok: false, code: "DISPUTE_NOT_FOUND", message: "Dispute not found." };
  }

  const order = demoStore.getOrder(dispute.orderId);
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
  };

  const saved = demoStore.updateDispute(updatedDispute);

  return {
    ok: true,
    dispute: saved,
    disclaimer: DISPUTE_EVIDENCE_DISCLAIMER,
  };
}

export type TakeDisputeResult =
  | { ok: true; dispute: Dispute }
  | { ok: false; code: string; message: string };

export function takeDisputeCase({
  disputeId,
  reviewerId,
  now,
}: {
  disputeId: string;
  reviewerId: string;
  now: string;
}): TakeDisputeResult {
  const dispute = demoStore.getDispute(disputeId);

  if (!dispute) {
    return { ok: false, code: "DISPUTE_NOT_FOUND", message: "Dispute not found." };
  }

  if (dispute.status !== "open") {
    return { ok: false, code: "DISPUTE_NOT_OPEN", message: "Only an open dispute can be taken for review." };
  }

  const updatedDispute: Dispute = {
    ...dispute,
    status: "under_review",
    assignedReviewerId: reviewerId,
  };

  const saved = demoStore.updateDispute(updatedDispute);

  const order = demoStore.getOrder(dispute.orderId);
  const auditEntry = {
    id: `aud_${dispute.orderId}_disputed_${now}`,
    orderId: dispute.orderId,
    actorId: reviewerId,
    actorRole: "reviewer" as const,
    action: "dispute.taken" as const,
    event: "take_dispute_case" as const,
    description: `Reviewer ${reviewerId} took dispute ${disputeId} for review.`,
    milestoneId: dispute.milestoneId,
    fromStatus: "disputed" as OrderStatus,
    toStatus: "disputed" as OrderStatus,
    createdAt: now,
  };

  if (order) {
    const updatedOrder = { ...order, auditLog: [...(order.auditLog ?? []), auditEntry] };
    demoStore.updateOrder(updatedOrder);
  }

  return { ok: true, dispute: saved };
}

export type DecideDisputeResult =
  | { ok: true; dispute: Dispute; order: Order }
  | { ok: false; code: string; message: string; guard?: string };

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
  const dispute = demoStore.getDispute(disputeId);

  if (!dispute) {
    return { ok: false, code: "DISPUTE_NOT_FOUND", message: "Dispute not found." };
  }

  if (dispute.status !== "under_review") {
    return { ok: false, code: "DISPUTE_NOT_UNDER_REVIEW", message: "Only a dispute under review can be decided." };
  }

  if (dispute.assignedReviewerId !== reviewerId) {
    return { ok: false, code: "DISPUTE_REVIEWER_MISMATCH", message: "Only the reviewer assigned to this dispute can decide." };
  }

  if (!canReviewerDecide(dispute, reviewerId, now)) {
    return {
      ok: false,
      code: "DISPUTE_RESPONSE_DEADLINE_PENDING",
      message: "The other party must submit evidence or the response deadline must pass before a decision can be made.",
    };
  }

  const order = demoStore.getOrder(dispute.orderId);

  if (!order) {
    return { ok: false, code: "ORDER_NOT_FOUND", message: "Order not found." };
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

  const result = transition(order, event, { id: reviewerId, role: "reviewer" }, now);

  if (!result.ok) {
    return { ok: false, code: result.error.code, message: result.error.message, guard: result.error.guard };
  }

  const outcome: DisputeOutcome =
    action === "release" ? "seller_upheld" : action === "refund" ? "buyer_upheld" : "split";

  const decision = {
    outcome,
    amountKobo,
    releaseKobo: action === "release" ? amountKobo : action === "split" ? releaseKobo ?? 0 : null,
    refundKobo: action === "refund" ? amountKobo : action === "split" ? refundKobo ?? 0 : null,
    explanation,
    reviewerId,
    decidedAt: now,
    idempotencyKey: `dispute:${disputeId}:${action}`,
  };

  const updatedDispute: Dispute = {
    ...dispute,
    status: action === "refund" ? "resolved_buyer" : action === "release" ? "resolved_seller" : "resolved_split",
    decision,
    outcome,
    resolvedAt: now,
  };

  const savedDispute = demoStore.updateDispute(updatedDispute);
  demoStore.updateOrder(result.order);

  return { ok: true, dispute: savedDispute, order: result.order };
}

export function withdrawDispute({
  disputeId,
  actorId,
  now,
}: {
  disputeId: string;
  actorId: string;
  now: string;
}): { ok: true } | { ok: false; code: string; message: string; guard?: string } {
  const dispute = demoStore.getDispute(disputeId);

  if (!dispute) {
    return { ok: false, code: "DISPUTE_NOT_FOUND", message: "Dispute not found." };
  }

  const order = demoStore.getOrder(dispute.orderId);

  if (!order) {
    return { ok: false, code: "ORDER_NOT_FOUND", message: "Order not found." };
  }

  const role: "buyer" | "seller" = order.buyerId === actorId ? "buyer" : "seller";
  const result = transition(
    order,
    { type: "withdraw_dispute" },
    { id: actorId, role },
    now,
  );

  if (!result.ok) {
    return { ok: false, code: result.error.code, message: result.error.message, guard: result.error.guard };
  }

  const updatedDispute: Dispute = {
    ...dispute,
    status: "withdrawn",
    outcome: "withdrawn",
    decision: {
      outcome: "withdrawn",
      amountKobo: 0,
      releaseKobo: 0,
      refundKobo: 0,
      explanation: "The dispute was withdrawn before a decision.",
      reviewerId: dispute.assignedReviewerId ?? dispute.raisedBy,
      decidedAt: now,
      idempotencyKey: `dispute:${disputeId}:withdrawn`,
    },
    resolvedAt: now,
  };

  demoStore.updateDispute(updatedDispute);
  demoStore.updateOrder(result.order);

  return { ok: true };
}
