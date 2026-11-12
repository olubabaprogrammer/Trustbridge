import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order } from "@/types";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-held-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { getOrderPaymentLedger, paymentProvider } from "@/server/payments";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";

const ORDER: Order = {
  id: "ord_held",
  reference: "TB-HELD-9001",
  buyerId: "usr_buyer_chiamaka",
  sellerId: "usr_seller_amara",
  businessId: "biz_amara",
  title: "Held balance test order",
  description: "The ledger held and the approved-milestone held disagree.",
  quantity: 1,
  totalAmountKobo: 6_000_000,
  currency: "NGN",
  status: "disputed",
  realm: "demo",
  version: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  agreement: {
    id: "agr_held",
    orderId: "ord_held",
    acceptanceCriteria: "The agreed work is delivered.",
    cancellationTerms: "Cancel before funding.",
    refundTerms: "Unapproved milestones are refunded.",
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    createdBySellerAt: "2026-10-01T00:00:00.000Z",
    acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
    milestones: [
      {
        id: "ms_held_a",
        agreementId: "agr_held",
        orderId: "ord_held",
        position: 1,
        title: "Milestone A",
        description: "Already approved.",
        amountKobo: 2_000_000,
        dueDate: "2026-11-05T00:00:00.000Z",
        status: "approved",
        submittedAt: "2026-11-01T10:00:00.000Z",
        approvedAt: "2026-11-02T10:00:00.000Z",
      },
      {
        id: "ms_held_b",
        agreementId: "agr_held",
        orderId: "ord_held",
        position: 2,
        title: "Milestone B",
        description: "Submitted and disputed.",
        amountKobo: 2_000_000,
        dueDate: "2026-11-10T00:00:00.000Z",
        status: "submitted",
        submittedAt: "2026-11-05T10:00:00.000Z",
        approvedAt: null,
      },
      {
        id: "ms_held_c",
        agreementId: "agr_held",
        orderId: "ord_held",
        position: 3,
        title: "Milestone C",
        description: "Not started.",
        amountKobo: 2_000_000,
        dueDate: "2026-11-15T00:00:00.000Z",
        status: "pending",
        submittedAt: null,
        approvedAt: null,
      },
    ],
  },
};

const DISPUTE: Dispute = {
  id: "dis_held",
  orderId: "ord_held",
  milestoneId: null,
  raisedBy: "usr_buyer_chiamaka",
  assignedReviewerId: "usr_reviewer_kemi",
  reasonCategory: "work_not_delivered",
  description: "The remaining work was not delivered.",
  status: "under_review",
  responseDeadlineAt: "2026-11-13T12:00:00.000Z",
  heldAtOpeningKobo: 3_000_000,
  evidence: [],
  decision: null,
  outcome: null,
  version: 1,
  createdAt: "2026-11-06T12:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  resolvedAt: null,
};

// Order total minus approved milestones = 6,000,000 - 2,000,000 = 4,000,000.
// The ledger (funded 6,000,000 minus an earlier release of 3,000,000) holds
// 3,000,000. The ledger is the source of truth for a dispute decision.
async function seedScenario(): Promise<void> {
  await demoStore.createOrder(ORDER);
  await demoStore.createDispute(DISPUTE);
  await demoStore.createPayment({
    id: "pay_held_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funding",
    amountKobo: 6_000_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_held_funding",
    eventId: "evt_held_funding",
    simulated: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: "led_held_funding",
    paymentReference: "pay_held_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funded",
    amountKobo: 6_000_000,
    idempotencyKey: "funding:pay_held_funding",
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: "led_held_earlier_release",
    paymentReference: "pay_held_earlier_release",
    orderId: ORDER.id,
    milestoneId: null,
    type: "released",
    amountKobo: 3_000_000,
    idempotencyKey: "release:ord_held:earlier",
    createdAt: "2026-11-04T10:00:00.000Z",
  });
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
  await seedScenario();
});

afterEach(async () => {
  vi.unstubAllEnvs();
});

describe("dispute decisions use the ledger held balance", () => {
  it("releases the true ledger held amount when it differs from the approved-milestone held amount", async () => {
    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: DISPUTE.id,
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 3_000_000,
    });

    expect(result.ok).toBe(true);
    expect((await getOrderPaymentLedger(ORDER.id)).summary.heldKobo).toBe(0);
  });

  it("rejects a release for the approved-milestone amount because it exceeds the ledger held balance", async () => {
    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: DISPUTE.id,
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 4_000_000,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_AMOUNT_MISMATCH");
    }

    expect((await getOrderPaymentLedger(ORDER.id)).summary.heldKobo).toBe(3_000_000);
  });

  it("accepts a refund for the true ledger held amount when it differs from the approved-milestone amount", async () => {
    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 3_000_000,
      reason: "The remaining work was not delivered.",
    });

    expect(result.ok).toBe(true);
  });

  it("rejects a refund for the approved-milestone amount because it exceeds the ledger held balance", async () => {
    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE.id,
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 4_000_000,
      reason: "The remaining work was not delivered.",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_AMOUNT_MISMATCH");
    }
  });
});
