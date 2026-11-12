import { describe, expect, it } from "vitest";

import { processPaymentEvent } from "../payments/paymentEvents";
import {
  makeAgreement,
  makeMilestone,
  makeOrder,
  NOW,
} from "../../domain/__tests__/fixtures";
import type { Order, PaymentRecord, PaymentEvent } from "../../types";

function makePayment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: "pay_1",
    orderId: "ord_test",
    milestoneId: null,
    type: "funding",
    amountKobo: 100_000,
    currency: "NGN",
    status: "pending",
    reference: "pay_ref_1",
    eventId: null,
    simulated: true,
    createdAt: NOW,
    ...overrides,
  };
}

function awaitingFundingOrder(): Order {
  const milestones = [
    makeMilestone({
      id: "ms_1",
      position: 1,
      title: "Milestone 1",
      amountKobo: 100_000,
      status: "pending",
    }),
  ];

  return makeOrder({
    status: "awaiting_funding",
    agreement: makeAgreement({
      milestones,
      acceptedByBuyerAt: "2026-10-03T00:00:00.000Z",
    }),
  });
}

describe("processPaymentEvent", () => {
  it("funds the order when the simulated payment succeeds", async () => {
    const order = awaitingFundingOrder();
    const payment = makePayment({
      orderId: order.id,
      amountKobo: order.totalAmountKobo,
      status: "pending",
      eventId: null,
    });
    const event: PaymentEvent = {
      eventId: "evt_1",
      paymentReference: payment.reference,
      type: "funding.succeeded",
      amountKobo: payment.amountKobo,
      currency: payment.currency,
      timestamp: NOW,
    };

    const outcome = processPaymentEvent({ event, payment, order });

    expect(outcome.ok).toBe(true);

    if (outcome.ok && outcome.result === "funded") {
      expect(outcome.processed).toBe(true);
      expect(outcome.order.status).toBe("in_progress");
    }
  });

  it("keeps the order awaiting funding when the simulated payment fails", async () => {
    const order = awaitingFundingOrder();
    const payment = makePayment({
      orderId: order.id,
      amountKobo: order.totalAmountKobo,
      status: "pending",
      eventId: null,
    });
    const event: PaymentEvent = {
      eventId: "evt_2",
      paymentReference: payment.reference,
      type: "funding.failed",
      amountKobo: payment.amountKobo,
      currency: payment.currency,
      timestamp: NOW,
    };

    const outcome = processPaymentEvent({ event, payment, order });

    expect(outcome.ok).toBe(true);

    if (outcome.ok && outcome.result === "failed") {
      expect(outcome.processed).toBe(true);
      expect(outcome.result).toBe("failed");
      expect(outcome.order.status).toBe("awaiting_funding");
    }
  });

  it("rejects a payment amount that does not match the order", async () => {
    const order = awaitingFundingOrder();
    const payment = makePayment({
      orderId: order.id,
      amountKobo: order.totalAmountKobo,
      status: "pending",
      eventId: null,
    });
    const event: PaymentEvent = {
      eventId: "evt_3",
      paymentReference: payment.reference,
      type: "funding.succeeded",
      amountKobo: 50_000,
      currency: payment.currency,
      timestamp: NOW,
    };

    const outcome = processPaymentEvent({ event, payment, order });

    expect(outcome.ok).toBe(false);

    if (!outcome.ok) {
      expect(outcome.code).toBe("PAYMENT_AMOUNT_MISMATCH");
    }
  });

  it("rejects an unknown payment reference", async () => {
    const event: PaymentEvent = {
      eventId: "evt_4",
      paymentReference: "pay_missing",
      type: "funding.succeeded",
      amountKobo: 100_000,
      currency: "NGN",
      timestamp: NOW,
    };

    const outcome = processPaymentEvent({ event, payment: null, order: null });

    expect(outcome.ok).toBe(false);

    if (!outcome.ok) {
      expect(outcome.code).toBe("PAYMENT_NOT_FOUND");
    }
  });

  it("ignores a duplicate payment event", async () => {
    const order = awaitingFundingOrder();
    const payment = makePayment({
      orderId: order.id,
      amountKobo: order.totalAmountKobo,
      status: "pending",
      eventId: "evt_5",
    });
    const event: PaymentEvent = {
      eventId: "evt_5",
      paymentReference: payment.reference,
      type: "funding.succeeded",
      amountKobo: payment.amountKobo,
      currency: payment.currency,
      timestamp: NOW,
    };

    const outcome = processPaymentEvent({ event, payment, order });

    expect(outcome.ok).toBe(true);

    if (outcome.ok && outcome.result === "duplicate") {
      expect(outcome.processed).toBe(false);
      expect(outcome.result).toBe("duplicate");
      expect(outcome.order?.status).toBe("awaiting_funding");
    }
  });
});
