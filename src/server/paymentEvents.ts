import { transition, type TransitionActor } from "@/domain/orderStateMachine";
import type { Order, PaymentEvent, PaymentRecord } from "@/types";

export type ProcessPaymentEventOutcome =
  | { ok: true; processed: boolean; result: "funded"; order: Order }
  | { ok: true; processed: boolean; result: "failed"; order: Order }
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

  if (input.event.type === "funding.failed") {
    return { ok: true, processed: true, result: "failed", order: input.order };
  }

  const actor: TransitionActor = {
    id: input.order.buyerId,
    role: "buyer",
  };

  const result = transition(input.order, { type: "fund_order" }, actor, new Date().toISOString());

  if (!result.ok) {
    return { ok: false, code: result.error.code, message: result.error.message };
  }

  return { ok: true, processed: true, result: "funded", order: result.order };
}
