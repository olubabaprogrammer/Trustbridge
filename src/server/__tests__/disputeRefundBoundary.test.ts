import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order, PaymentRecord } from "@/types";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-refund-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import {
  getOrderPaymentLedger,
  paymentProvider,
} from "@/server/payments";
import { signPaymentEvent } from "@/server/payments/config";
import { handlePaymentEvent } from "@/server/payments/webhook";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";
const REVIEWER_ID = "usr_reviewer_kemi";

const ORDER = {
  id: "ord_refund",
  reference: "TB-REFUND-9002",
  buyerId: "usr_buyer_chiamaka",
  sellerId: "usr_seller_amara",
  businessId: "biz_amara",
  title: "Refund boundary test order",
  description: "Refund through the signed webhook.",
  quantity: 1,
  totalAmountKobo: 6_000_000,
  currency: "NGN",
  status: "disputed",
  realm: "demo",
  version: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  agreement: {
    id: "agr_refund",
    orderId: "ord_refund",
    acceptanceCriteria: "The agreed work is delivered.",
    cancellationTerms: "Cancel before funding.",
    refundTerms: "Unapproved milestones are refunded.",
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    createdBySellerAt: "2026-10-01T00:00:00.000Z",
    acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
    milestones: [
      {
        id: "ms_refund_a",
        agreementId: "agr_refund",
        orderId: "ord_refund",
        position: 1,
        title: "Milestone A",
        description: "Disputed work.",
        amountKobo: 6_000_000,
        dueDate: "2026-11-05T00:00:00.000Z",
        status: "submitted",
        submittedAt: "2026-11-01T10:00:00.000Z",
        approvedAt: null,
      },
    ],
  },
} satisfies Order;

const DISPUTE: Dispute = {
  id: "dis_refund",
  orderId: ORDER.id,
  milestoneId: null,
  raisedBy: "usr_buyer_chiamaka",
  assignedReviewerId: REVIEWER_ID,
  reasonCategory: "work_not_delivered",
  description: "The work was not delivered.",
  status: "under_review",
  responseDeadlineAt: "2026-11-13T12:00:00.000Z",
  heldAtOpeningKobo: 6_000_000,
  evidence: [],
  decision: null,
  outcome: null,
  version: 1,
  createdAt: "2026-11-06T12:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  resolvedAt: null,
};

async function seedScenario(
  { funded = true }: { funded?: boolean } = {},
): Promise<void> {
  await demoStore.createOrder(ORDER);
  await demoStore.createDispute(DISPUTE);

  if (!funded) {
    return;
  }

  await demoStore.createPayment({
    id: "pay_refund_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funding",
    amountKobo: 6_000_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_refund_funding",
    eventId: "evt_refund_funding",
    simulated: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: "led_refund_funding",
    paymentReference: "pay_refund_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funded",
    amountKobo: 6_000_000,
    idempotencyKey: "funding:pay_refund_funding",
    createdAt: "2026-11-01T00:00:00.000Z",
  });
}

async function pendingRefundPayment(): Promise<PaymentRecord> {
  return await demoStore.createPayment({
    id: "pay_refund_dis_refund",
    orderId: ORDER.id,
    milestoneId: null,
    type: "refund",
    amountKobo: 6_000_000,
    currency: "NGN",
    status: "pending",
    reference: "pay_refund_dis_refund",
    eventId: null,
    simulated: true,
    createdAt: "2026-11-06T12:00:00.000Z",
  });
}

function refundEventBody(
  payment: PaymentRecord,
  timestamp = new Date().toISOString(),
): string {
  return JSON.stringify({
    eventId: `evt_${payment.reference}`,
    paymentReference: payment.reference,
    type: "refund.succeeded",
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    timestamp,
  });
}

async function refundLedgerEntries() {
  return (await getOrderPaymentLedger(ORDER.id)).entries.filter(
    (entry) => entry.type === "refunded",
  );
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
  await seedScenario();
});

afterEach(async () => {
  vi.unstubAllEnvs();
});

describe("refund through the payment boundary", () => {
  it("writes one refunded ledger entry when the signed refund event succeeds", async () => {
    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      amountKobo: 6_000_000,
      reason: "The work was not delivered.",
    });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.payment.type).toBe("refund");
      expect(result.payment.status).toBe("succeeded");
    }

    const ledger = await getOrderPaymentLedger(ORDER.id);

    expect(ledger.summary.refundedKobo).toBe(6_000_000);
    expect(ledger.summary.heldKobo).toBe(0);
    expect(await refundLedgerEntries()).toHaveLength(1);
  });

  it("ignores a duplicate refund request and keeps one ledger entry", async () => {
    const first = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      amountKobo: 6_000_000,
      reason: "The work was not delivered.",
    });
    const second = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      amountKobo: 6_000_000,
      reason: "The work was not delivered.",
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    if (second.ok) {
      expect(second.duplicate).toBe(true);
    }

    expect(await refundLedgerEntries()).toHaveLength(1);
    expect((await getOrderPaymentLedger(ORDER.id)).summary.refundedKobo).toBe(6_000_000);
  });

  it("rejects a refund above the held balance without writing a ledger entry", async () => {
    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      amountKobo: 7_000_000,
      reason: "Too much.",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_AMOUNT_MISMATCH");
    }

    expect(await refundLedgerEntries()).toHaveLength(0);
  });

  it("rejects a refund before the order is funded", async () => {
    await demoStore.reset("2026-11-06T12:00:00.000Z");
    await seedScenario({ funded: false });

    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      amountKobo: 6_000_000,
      reason: "No funding.",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("RELEASE_NOT_FUNDED");
    }

    expect(await refundLedgerEntries()).toHaveLength(0);
  });

  it("rejects a forged refund event and writes no ledger entry", async () => {
    const payment = await pendingRefundPayment();
    const rawBody = refundEventBody(payment);

    const result = await handlePaymentEvent({
      rawBody,
      signature: "forged-signature",
    });

    expect(result.status).toBe(401);
    expect(await refundLedgerEntries()).toHaveLength(0);
    expect((await demoStore.getPaymentByReference(payment.reference))?.status).toBe(
      "pending",
    );
  });

  it("rejects a stale refund event and writes no ledger entry", async () => {
    const payment = await pendingRefundPayment();
    const rawBody = refundEventBody(payment, "2020-01-01T00:00:00.000Z");

    const result = await handlePaymentEvent({
      rawBody,
      signature: signPaymentEvent(rawBody),
    });

    expect(result.status).toBe(400);
    expect((result.body as { code: string }).code).toBe("STALE_EVENT");
    expect(await refundLedgerEntries()).toHaveLength(0);
  });

  it("rejects a refund without a valid decision", async () => {
    await demoStore.updateDispute(
      { ...DISPUTE, status: "open" },
      DISPUTE.version,
    );

    const notUnderReview = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      amountKobo: 6_000_000,
      reason: "Not under review.",
    });
    const wrongReviewer = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: "usr_reviewer_other",
      amountKobo: 6_000_000,
      reason: "Wrong reviewer.",
    });
    const missing = await paymentProvider.refundDispute({
      disputeId: "dis_missing",
      reviewerId: REVIEWER_ID,
      amountKobo: 6_000_000,
      reason: "Missing dispute.",
    });

    expect(notUnderReview.ok).toBe(false);
    expect(wrongReviewer.ok).toBe(false);
    expect(missing.ok).toBe(false);

    if (!notUnderReview.ok) {
      expect(notUnderReview.code).toBe("DISPUTE_NOT_UNDER_REVIEW");
    }

    if (!wrongReviewer.ok) {
      expect(wrongReviewer.code).toBe("DISPUTE_NOT_UNDER_REVIEW");
    }

    if (!missing.ok) {
      expect(missing.code).toBe("DISPUTE_NOT_FOUND");
    }

    expect(await refundLedgerEntries()).toHaveLength(0);
  });

  it("rejects a refund from a reviewer who is not the assigned reviewer", async () => {
    await demoStore.updateDispute(
      {
        ...DISPUTE,
        status: "under_review",
        assignedReviewerId: "usr_reviewer_tunde",
      },
      DISPUTE.version,
    );

    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      amountKobo: 6_000_000,
      reason: "Not my case.",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_REVIEWER_MISMATCH");
    }

    expect(await refundLedgerEntries()).toHaveLength(0);
  });
});
