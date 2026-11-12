import { randomUUID } from "node:crypto";
import { UniqueConflictError } from "@/server/repository/errors";
import type { RepositoryClient } from "@/server/repository/types";
import { demoStore } from "@/server/store";
import type {
  Dispute,
  PaymentEvent,
  PaymentEventStatus,
  PaymentRecord,
} from "@/types";
import { signPaymentEvent } from "./config";
import { createPaymentLedger } from "./ledger";
import type {
  CreateFundingPaymentInput,
  DisputeDecisionResult,
  PaymentEventDelivery,
  PaymentEventResult,
  PaymentProvider,
  ReleaseDisputeFundsInput,
  ReleaseFundsInput,
  ReleaseFundsResult,
  RefundDisputeInput,
} from "./provider";
import { handlePaymentEvent } from "./webhook";

export function createSimulatedFundingEvent(
  payment: PaymentRecord,
  status: PaymentEventStatus,
): { rawBody: string; signature: string } {
  const event: PaymentEvent = {
    eventId: randomUUID(),
    paymentReference: payment.reference,
    type: status === "succeeded" ? "funding.succeeded" : "funding.failed",
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    timestamp: new Date().toISOString(),
  };
  const rawBody = JSON.stringify(event);

  return { rawBody, signature: signPaymentEvent(rawBody) };
}

export function createSimulatedReleaseEvent(payment: PaymentRecord): {
  rawBody: string;
  signature: string;
} {
  const event: PaymentEvent = {
    eventId: randomUUID(),
    paymentReference: payment.reference,
    type: "release.succeeded",
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    timestamp: new Date().toISOString(),
  };
  const rawBody = JSON.stringify(event);

  return { rawBody, signature: signPaymentEvent(rawBody) };
}

function matchesStoredDecisionLeg(
  dispute: Dispute,
  kind: "release" | "refund",
  input: {
    amountKobo: number;
    reference?: string;
    idempotencyKey?: string;
  },
): boolean {
  const progress = dispute.pendingDecision;

  if (!progress) {
    return false;
  }

  const leg = kind === "release" ? progress.releaseLeg : progress.refundLeg;

  if (!leg) {
    return false;
  }

  return (
    leg.amountKobo === input.amountKobo &&
    leg.reference === input.reference &&
    leg.idempotencyKey === input.idempotencyKey
  );
}

function partialDecisionError(kind: "release" | "refund"): DisputeDecisionResult {
  return {
    ok: false,
    code: "DISPUTE_PARTIAL_NOT_ALLOWED",
    message: `A partial ${kind} is only allowed for the reviewer decision that is already in progress, with its stored amount and reference.`,
  };
}

export function createSimulatedRefundEvent(payment: PaymentRecord): {
  rawBody: string;
  signature: string;
} {
  const event: PaymentEvent = {
    eventId: randomUUID(),
    paymentReference: payment.reference,
    type: "refund.succeeded",
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    timestamp: new Date().toISOString(),
  };
  const rawBody = JSON.stringify(event);

  return { rawBody, signature: signPaymentEvent(rawBody) };
}

export const simulatedPaymentProvider: PaymentProvider = {
  async createFundingPayment(
    input: CreateFundingPaymentInput,
  ): Promise<PaymentRecord> {
    const now = new Date().toISOString();
    const reference = `pay_${randomUUID()}`;
    const payment: PaymentRecord = {
      id: reference,
      orderId: input.orderId,
      milestoneId: null,
      type: "funding",
      amountKobo: input.amountKobo,
      currency: input.currency,
      status: "pending",
      reference,
      eventId: null,
      simulated: true,
      createdAt: now,
    };

    return await demoStore.createPayment(payment);
  },

  async receiveEvent(
    input: PaymentEventDelivery,
  ): Promise<PaymentEventResult> {
    return handlePaymentEvent(input);
  },

  async releaseFunds(
    input: ReleaseFundsInput,
  ): Promise<ReleaseFundsResult> {
    if (!input.store) {
      return demoStore.transaction((tx) =>
        simulatedPaymentProvider.releaseFunds({ ...input, store: tx }),
      );
    }

    const store = input.store;
    const order = await store.getOrder(input.orderId);

    if (!order) {
      return {
        ok: false,
        code: "ORDER_NOT_FOUND",
        message: "The order for this release does not exist.",
      };
    }

    const openDispute = (await store.getDisputesByOrderId(input.orderId)).find(
      (dispute) => dispute.status === "open",
    );

    if (openDispute) {
      return {
        ok: false,
        code: "DISPUTE_OPEN",
        message: `Order ${order.reference} has an open dispute, so held funds cannot be released. A reviewer must decide the dispute first.`,
      };
    }

    if (!Number.isSafeInteger(input.amountKobo) || input.amountKobo <= 0) {
      return {
        ok: false,
        code: "RELEASE_INVALID_AMOUNT",
        message: "Release amounts must be positive whole kobo.",
      };
    }

    const milestoneId = input.milestoneId ?? null;

    if (milestoneId) {
      const milestone = order.agreement?.milestones.find(
        (item) => item.id === milestoneId,
      );

      if (!milestone) {
        return {
          ok: false,
          code: "RELEASE_MILESTONE_NOT_FOUND",
          message: `Milestone "${milestoneId}" is not on order ${order.reference}.`,
        };
      }

      if (milestone.amountKobo !== input.amountKobo) {
        return {
          ok: false,
          code: "RELEASE_AMOUNT_MISMATCH",
          message: `Milestone "${milestone.title}" releases ${milestone.amountKobo} kobo, not ${input.amountKobo}.`,
        };
      }
    }

    const reference =
      input.reference ??
      (milestoneId
        ? `pay_release_${order.id}_${milestoneId}`
        : `pay_release_${order.id}_remaining`);
    const existing = await store.getPaymentByReference(reference);

    if (existing?.status === "succeeded") {
      if (existing.amountKobo !== input.amountKobo) {
        return {
          ok: false,
          code: "RELEASE_AMOUNT_MISMATCH",
          message: "This release was already completed for a different amount.",
        };
      }

      return { ok: true, duplicate: true, payment: existing };
    }

    const fundingPayment = (await store.getPayments()).find(
      (payment) =>
        payment.orderId === order.id &&
        payment.type === "funding" &&
        payment.status === "succeeded",
    );

    if (!fundingPayment) {
      return {
        ok: false,
        code: "RELEASE_NOT_FUNDED",
        message: `Order ${order.reference} has no succeeded funding payment to release.`,
      };
    }

    const summary = await createPaymentLedger(store).getSummary(order.id);

    if (summary.heldKobo < input.amountKobo) {
      return {
        ok: false,
        code: "RELEASE_EXCEEDS_HELD",
        message: `Order ${order.reference} holds ${summary.heldKobo} kobo, which is less than the ${input.amountKobo} kobo release.`,
      };
    }

    const now = new Date().toISOString();
    const payment: PaymentRecord = existing
      ? {
          ...existing,
          amountKobo: input.amountKobo,
          currency: order.currency,
          status: "pending",
          eventId: null,
          idempotencyKey: input.idempotencyKey ?? existing.idempotencyKey,
          createdAt: now,
        }
      : {
          id: reference,
          orderId: order.id,
          milestoneId,
          type: "milestone_release",
          amountKobo: input.amountKobo,
          currency: order.currency,
          status: "pending",
          reference,
          eventId: null,
          idempotencyKey: input.idempotencyKey,
          simulated: true,
          createdAt: now,
        };
    let savedPayment: PaymentRecord;

    try {
      savedPayment = existing
        ? await store.updatePayment(payment)
        : await store.createPayment(payment);
    } catch (error) {
      if (!(error instanceof UniqueConflictError)) {
        throw error;
      }

      const raced = await store.getPaymentByReference(reference);

      if (raced?.status === "succeeded" && raced.amountKobo === input.amountKobo) {
        return { ok: true, duplicate: true, payment: raced };
      }

      return {
        ok: false,
        code: "RELEASE_CONFLICT",
        message:
          "Another release for this milestone is already in progress. Reload the order and retry.",
      };
    }
    const { rawBody, signature } = createSimulatedReleaseEvent(savedPayment);
    const eventResult = await handlePaymentEvent({
      rawBody,
      signature,
      store,
    });

    if (eventResult.status !== 200) {
      const body = eventResult.body as {
        error?: string;
        code?: string;
      };

      return {
        ok: false,
        code: "RELEASE_EVENT_REJECTED",
        message: body.error ?? "The signed release event was rejected.",
      };
    }

    const savedAfterEvent =
      (await store.getPaymentByReference(reference)) ?? savedPayment;

    return { ok: true, duplicate: false, payment: savedAfterEvent };
  },

  async releaseDisputeFunds(
    input: ReleaseDisputeFundsInput,
  ): Promise<DisputeDecisionResult> {
    if (!input.store) {
      return demoStore.transaction((tx) =>
        simulatedPaymentProvider.releaseDisputeFunds({ ...input, store: tx }),
      );
    }

    const store: RepositoryClient = input.store;
    const dispute = await store.getDispute(input.disputeId);

    if (!dispute) {
      return {
        ok: false,
        code: "DISPUTE_NOT_FOUND",
        message: `Dispute "${input.disputeId}" was not found.`,
      };
    }

    if (dispute.status !== "under_review") {
      return {
        ok: false,
        code: "DISPUTE_NOT_UNDER_REVIEW",
        message: `Dispute "${input.disputeId}" is not under review, so a reviewer decision cannot be made yet.`,
      };
    }

    if (dispute.assignedReviewerId !== input.reviewerId) {
      return {
        ok: false,
        code: "DISPUTE_REVIEWER_MISMATCH",
        message: `Dispute "${input.disputeId}" is assigned to reviewer ${dispute.assignedReviewerId}, not to reviewer ${input.reviewerId}.`,
      };
    }

    if (
      input.allowPartial &&
      !matchesStoredDecisionLeg(dispute, "release", input)
    ) {
      return partialDecisionError("release");
    }

    const reference =
      input.reference ?? `pay_release_${dispute.orderId}_remaining`;
    const existing = await store.getPaymentByReference(reference);

    if (existing?.status === "succeeded") {
      if (existing.amountKobo !== input.amountKobo) {
        return {
          ok: false,
          code: "DISPUTE_AMOUNT_MISMATCH",
          message: "This release was already completed for a different amount.",
        };
      }

      return { ok: true, duplicate: true, payment: existing };
    }

    const heldKobo = (await createPaymentLedger(store).getSummary(dispute.orderId))
      .heldKobo;
    const amountIsAllowed = input.allowPartial
      ? input.amountKobo <= heldKobo
      : input.amountKobo === heldKobo;

    if (!amountIsAllowed) {
      return {
        ok: false,
        code: "DISPUTE_AMOUNT_MISMATCH",
        message: `Dispute "${input.disputeId}" holds ${heldKobo}, not ${input.amountKobo}.`,
      };
    }

    const release = await simulatedPaymentProvider.releaseFunds({
      orderId: dispute.orderId,
      milestoneId: null,
      amountKobo: input.amountKobo,
      reference,
      idempotencyKey: input.idempotencyKey,
      store,
    });

    if (!release.ok) {
      return { ok: false, code: release.code, message: release.message };
    }

    return { ok: true, duplicate: release.duplicate, payment: release.payment };
  },

  async refundDispute(input: RefundDisputeInput): Promise<DisputeDecisionResult> {
    if (!input.store) {
      return demoStore.transaction((tx) =>
        simulatedPaymentProvider.refundDispute({ ...input, store: tx }),
      );
    }

    const store: RepositoryClient = input.store;
    const dispute = await store.getDispute(input.disputeId);

    if (!dispute) {
      return {
        ok: false,
        code: "DISPUTE_NOT_FOUND",
        message: `Dispute "${input.disputeId}" was not found.`,
      };
    }

    if (dispute.status !== "under_review") {
      return {
        ok: false,
        code: "DISPUTE_NOT_UNDER_REVIEW",
        message: `Dispute "${input.disputeId}" is not under review, so a refund decision cannot be made yet.`,
      };
    }

    if (dispute.assignedReviewerId !== input.reviewerId) {
      return {
        ok: false,
        code: "DISPUTE_REVIEWER_MISMATCH",
        message: `Dispute "${input.disputeId}" is assigned to reviewer ${dispute.assignedReviewerId}, not to reviewer ${input.reviewerId}.`,
      };
    }

    if (
      input.allowPartial &&
      !matchesStoredDecisionLeg(dispute, "refund", input)
    ) {
      return partialDecisionError("refund");
    }

    const reference = input.reference ?? `pay_refund_${dispute.id}`;
    const existing = await store.getPaymentByReference(reference);

    if (existing?.status === "succeeded") {
      if (existing.amountKobo !== input.amountKobo) {
        return {
          ok: false,
          code: "DISPUTE_AMOUNT_MISMATCH",
          message: "This refund was already completed for a different amount.",
        };
      }

      return { ok: true, duplicate: true, payment: existing };
    }

    const order = await store.getOrder(dispute.orderId);
    const fundingPayment = (await store.getPayments()).find(
      (payment) =>
        payment.orderId === dispute.orderId &&
        payment.type === "funding" &&
        payment.status === "succeeded",
    );

    if (!fundingPayment) {
      return {
        ok: false,
        code: "RELEASE_NOT_FUNDED",
        message: `Order ${order?.reference ?? dispute.orderId} has no succeeded funding payment to refund.`,
      };
    }

    const heldKobo = (await createPaymentLedger(store).getSummary(dispute.orderId))
      .heldKobo;
    const amountIsAllowed = input.allowPartial
      ? input.amountKobo <= heldKobo
      : input.amountKobo === heldKobo;

    if (!amountIsAllowed) {
      return {
        ok: false,
        code: "DISPUTE_AMOUNT_MISMATCH",
        message: `Dispute "${input.disputeId}" holds ${heldKobo}, not ${input.amountKobo}.`,
      };
    }

    const now = new Date().toISOString();
    const refundPayment: PaymentRecord = existing
      ? {
          ...existing,
          amountKobo: input.amountKobo,
          currency: order?.currency ?? "NGN",
          status: "pending",
          eventId: null,
          idempotencyKey: input.idempotencyKey ?? existing.idempotencyKey,
          createdAt: now,
        }
      : {
          id: reference,
          orderId: dispute.orderId,
          milestoneId: dispute.milestoneId,
          type: "refund",
          amountKobo: input.amountKobo,
          currency: order?.currency ?? "NGN",
          status: "pending",
          reference,
          eventId: null,
          idempotencyKey: input.idempotencyKey,
          simulated: true,
          createdAt: now,
        };
    const savedPayment = existing
      ? await store.updatePayment(refundPayment)
      : await store.createPayment(refundPayment);
    const { rawBody, signature } = createSimulatedRefundEvent(savedPayment);
    const eventResult = await handlePaymentEvent({ rawBody, signature, store });

    if (eventResult.status !== 200) {
      const body = eventResult.body as {
        error?: string;
        code?: string;
      };

      return {
        ok: false,
        code: "RELEASE_EVENT_REJECTED",
        message: body.error ?? "The signed refund event was rejected.",
      };
    }

    const savedAfterEvent =
      (await store.getPaymentByReference(reference)) ?? savedPayment;

    return { ok: true, duplicate: false, payment: savedAfterEvent };
  },

  async refund(): Promise<never> {
    throw new Error(
      "Arbitrary refunds are not allowed. Use refundDispute with a valid reviewer decision.",
    );
  },
};
