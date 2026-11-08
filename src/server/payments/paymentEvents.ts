import { transition, type TransitionActor } from "@/domain/orderStateMachine";
import type { Order, PaymentEvent, PaymentRecord } from "@/types";

export type ProcessPaymentEventOutcome =
  | { ok: true; processed: boolean; result: "funded"; order: Order }
  | { ok: true; processed: boolean; result: "failed"; order: Order }
  | { ok: true; processed: boolean; result: "released"; order: Order }
  | { ok: true; processed: boolean; result: "refunded"; order: Order }
  | {
      ok: true;
      processed: boolean;
      result: "duplicate";
      order: Order | null;
    }
  | { ok: false; code: string; message: string };

export function processPaymentEvent(input: {
  event: PaymentEvent;
  payment: PaymentRecord | null;
  order: Order | null;
}): ProcessPaymentEventOutcome {
  if (!input.payment) {
    return {
      ok: false,
      code: "PAYMENT_NOT_FOUND",
      message: "No payment exists for this reference.",
    };
  }

  if (input.payment.eventId === input.event.eventId) {
    return {
      ok: true,
      processed: false,
      result: "duplicate",
      order: input.order,
    };
  }

  if (!input.order) {
    return {
      ok: false,
      code: "ORDER_NOT_FOUND",
      message: "The order for this payment does not exist.",
    };
  }

  if (input.event.amountKobo !== input.payment.amountKobo) {
    return {
      ok: false,
      code: "PAYMENT_AMOUNT_MISMATCH",
      message: "The payment amount does not match the order amount.",
    };
  }

  if (input.event.currency !== input.payment.currency) {
    return {
      ok: false,
      code: "PAYMENT_CURRENCY_MISMATCH",
      message: "The payment currency does not match the order currency.",
    };
  }

  if (input.event.type === "release.succeeded") {
    if (input.payment.type !== "milestone_release") {
      return {
        ok: false,
        code: "PAYMENT_TYPE_MISMATCH",
        message: "A release event requires a milestone release payment.",
      };
    }

    if (input.payment.milestoneId) {
      const milestone = input.order.agreement?.milestones.find(
        (item) => item.id === input.payment?.milestoneId,
      );

      if (!milestone) {
        return {
          ok: false,
          code: "MILESTONE_NOT_FOUND",
          message: "The milestone for this release does not exist.",
        };
      }

      if (milestone.amountKobo !== input.event.amountKobo) {
        return {
          ok: false,
          code: "RELEASE_AMOUNT_MISMATCH",
          message:
            "A milestone release must equal that milestone's agreed amount.",
        };
      }
    }

    return {
      ok: true,
      processed: true,
      result: "released",
      order: input.order,
    };
  }

  if (input.event.type === "refund.succeeded") {
    if (input.payment.type !== "refund") {
      return {
        ok: false,
        code: "PAYMENT_TYPE_MISMATCH",
        message: "A refund event requires a refund payment.",
      };
    }

    return {
      ok: true,
      processed: true,
      result: "refunded",
      order: input.order,
    };
  }

  if (input.payment.type !== "funding") {
    return {
      ok: false,
      code: "PAYMENT_TYPE_MISMATCH",
      message: "A funding event requires a funding payment.",
    };
  }

  if (input.event.type === "funding.failed") {
    if (input.payment.status === "succeeded") {
      return {
        ok: false,
        code: "PAYMENT_ALREADY_SUCCEEDED",
        message: `Payment ${input.payment.reference} has already succeeded and cannot be marked as failed. Use a refund or a dispute decision instead.`,
      };
    }

    return { ok: true, processed: true, result: "failed", order: input.order };
  }

  const actor: TransitionActor = {
    id: input.order.buyerId,
    role: "buyer",
  };

  const result = transition(
    input.order,
    { type: "fund_order" },
    actor,
    new Date().toISOString(),
  );

  if (!result.ok) {
    return { ok: false, code: result.error.code, message: result.error.message };
  }

  return { ok: true, processed: true, result: "funded", order: result.order };
}
