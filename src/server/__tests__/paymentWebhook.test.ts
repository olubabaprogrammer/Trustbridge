import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  makeAgreement,
  makeMilestone,
  makeOrder,
} from "@/domain/__tests__/fixtures";
import type { Order, PaymentEvent, PaymentRecord } from "@/types";

const mocks = vi.hoisted(() => ({
  store: {
    getPaymentByReference: vi.fn(),
    getOrder: vi.fn(),
    updatePayment: vi.fn(),
    updateOrder: vi.fn(),
    getLedgerEntries: vi.fn(),
    appendLedgerEntry: vi.fn(),
    transaction: vi.fn(),
  },
}));

vi.mock("@/server/store", () => ({ demoStore: mocks.store }));

import { POST as receivePaymentEvent } from "@/app/api/payments/events/route";

const TEST_SECRET = "test-payment-webhook-secret";

let order: Order;
let payment: PaymentRecord;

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

function makePayment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: "pay_1",
    orderId: order.id,
    milestoneId: null,
    type: "funding",
    amountKobo: order.totalAmountKobo,
    currency: "NGN",
    status: "pending",
    reference: "pay_ref_1",
    eventId: null,
    simulated: true,
    createdAt: "2026-10-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeEvent(overrides: Partial<PaymentEvent> = {}): PaymentEvent {
  return {
    eventId: "evt_1",
    paymentReference: payment.reference,
    type: "funding.succeeded",
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

function sign(rawBody: string, secret = TEST_SECRET): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

function signedRequest(event: PaymentEvent, secret = TEST_SECRET): Request {
  const rawBody = JSON.stringify(event);

  return new Request("http://test/api/payments/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-payment-signature": sign(rawBody, secret),
    },
    body: rawBody,
  });
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  order = awaitingFundingOrder();
  payment = makePayment();
  mocks.store.getPaymentByReference.mockReturnValue(payment);
  mocks.store.getOrder.mockReturnValue(order);
  mocks.store.updatePayment.mockImplementation(
    (updated: PaymentRecord) => updated,
  );
  mocks.store.updateOrder.mockImplementation((updated: Order) => updated);
  mocks.store.getLedgerEntries.mockReturnValue([]);
  mocks.store.appendLedgerEntry.mockImplementation((entry) => ({
    entry,
    appended: true,
  }));
  mocks.store.transaction.mockImplementation((work) => work(mocks.store));
});

afterEach(async () => {
  vi.unstubAllEnvs();
});

describe("POST /api/payments/events signature checks", () => {
  it("rejects an event with no signature", async () => {
    const event = makeEvent();
    const response = await receivePaymentEvent(
      new Request("http://test/api/payments/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "INVALID_SIGNATURE",
    });
  });

  it("rejects an event with a wrong signature", async () => {
    const response = await receivePaymentEvent(
      signedRequest(makeEvent(), "wrong-secret"),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "INVALID_SIGNATURE",
    });
  });

  it("rejects an event with an old timestamp", async () => {
    const oldEvent = makeEvent({
      timestamp: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    });

    const response = await receivePaymentEvent(signedRequest(oldEvent));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "STALE_EVENT" });
  });

  it("accepts a valid signed event and funds the order", async () => {
    const response = await receivePaymentEvent(signedRequest(makeEvent()));
    const body = (await response.json()) as {
      processed: boolean;
      result: string;
      order: Order;
    };

    expect(response.status).toBe(200);
    expect(body.processed).toBe(true);
    expect(body.result).toBe("funded");
    expect(body.order.status).toBe("in_progress");
    expect(payment.status).toBe("succeeded");
    expect(payment.eventId).toBe("evt_1");
    expect(mocks.store.updatePayment).toHaveBeenCalledTimes(1);
    expect(mocks.store.updateOrder).toHaveBeenCalledTimes(1);
    expect(mocks.store.appendLedgerEntry).toHaveBeenCalledTimes(1);
    expect(mocks.store.appendLedgerEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "funded",
        orderId: order.id,
        milestoneId: null,
        paymentReference: payment.reference,
        amountKobo: payment.amountKobo,
        idempotencyKey: `funding:${payment.reference}`,
      }),
    );
  });

  it("does not write a ledger entry when the funding fails", async () => {
    const event = makeEvent({ type: "funding.failed" });

    const response = await receivePaymentEvent(signedRequest(event));

    expect(response.status).toBe(200);
    expect(mocks.store.appendLedgerEntry).not.toHaveBeenCalled();
    expect(mocks.store.updateOrder).not.toHaveBeenCalled();
  });

  it("ignores a duplicate event", async () => {
    const event = makeEvent();

    const first = await receivePaymentEvent(signedRequest(event));
    const second = await receivePaymentEvent(signedRequest(event));
    const secondBody = (await second.json()) as {
      processed: boolean;
      result: string;
    };

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(secondBody.processed).toBe(false);
    expect(secondBody.result).toBe("duplicate");
    expect(mocks.store.updateOrder).toHaveBeenCalledTimes(1);
    expect(mocks.store.appendLedgerEntry).toHaveBeenCalledTimes(1);
  });

  it("rejects an event with the wrong amount", async () => {
    const response = await receivePaymentEvent(
      signedRequest(makeEvent({ amountKobo: payment.amountKobo + 1 })),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "PAYMENT_AMOUNT_MISMATCH",
    });
  });

  it("rejects an event for an unknown payment reference", async () => {
    mocks.store.getPaymentByReference.mockReturnValue(null);

    const response = await receivePaymentEvent(
      signedRequest(makeEvent({ paymentReference: "pay_missing" })),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      code: "PAYMENT_NOT_FOUND",
    });
  });
});
