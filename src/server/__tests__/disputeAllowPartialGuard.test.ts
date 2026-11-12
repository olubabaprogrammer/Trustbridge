import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order } from "@/types";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-partial-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { getOrderPaymentLedger, paymentProvider } from "@/server/payments";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";
const REVIEWER_ID = "usr_reviewer_kemi";
const DISPUTE_ID = "dis_partial";

const ORDER = {
  id: "ord_partial",
  reference: "TB-PARTIAL-9005",
  buyerId: "usr_buyer_chiamaka",
  sellerId: "usr_seller_amara",
  businessId: "biz_amara",
  title: "Partial guard test order",
  description: "allowPartial must be bound to a stored decision.",
  quantity: 1,
  totalAmountKobo: 6_000_000,
  currency: "NGN",
  status: "disputed",
  realm: "demo",
  version: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  agreement: {
    id: "agr_partial",
    orderId: "ord_partial",
    acceptanceCriteria: "The agreed work is delivered.",
    cancellationTerms: "Cancel before funding.",
    refundTerms: "Unapproved milestones are refunded.",
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    createdBySellerAt: "2026-10-01T00:00:00.000Z",
    acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
    milestones: [
      {
        id: "ms_partial_a",
        agreementId: "agr_partial",
        orderId: "ord_partial",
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

const BASE_DISPUTE: Dispute = {
  id: DISPUTE_ID,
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

async function seedScenario(dispute: Dispute = BASE_DISPUTE): Promise<void> {
  await demoStore.createOrder(ORDER);
  await demoStore.createDispute(dispute);
  await demoStore.createPayment({
    id: "pay_partial_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funding",
    amountKobo: 6_000_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_partial_funding",
    eventId: "evt_partial_funding",
    simulated: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: "led_partial_funding",
    paymentReference: "pay_partial_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funded",
    amountKobo: 6_000_000,
    idempotencyKey: "funding:pay_partial_funding",
    createdAt: "2026-11-01T00:00:00.000Z",
  });
}

function withPendingSplit(): Dispute {
  return {
    ...BASE_DISPUTE,
    pendingDecision: {
      outcome: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      reviewerId: REVIEWER_ID,
      startedAt: "2026-11-08T12:00:00.000Z",
      releaseLeg: {
        reference: `pay_dispute_${DISPUTE_ID}_release`,
        idempotencyKey: `dispute:${DISPUTE_ID}:release`,
        amountKobo: 4_000_000,
        done: false,
      },
      refundLeg: {
        reference: `pay_refund_${DISPUTE_ID}`,
        idempotencyKey: `dispute:${DISPUTE_ID}:refund`,
        amountKobo: 2_000_000,
        done: false,
      },
    },
  };
}

async function ledger() {
  return getOrderPaymentLedger(ORDER.id);
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

// Retained for Block 10: a real provider may resume a stored partial leg, so
// allowPartial must only accept the attempt's own amount, reference and
// idempotency key.
describe("allowPartial is only valid for a stored reviewer decision", () => {
  it("ignores allowPartial on an ordinary releaseFunds call and still requires the milestone amount", async () => {
    await seedScenario();

    const input = {
      orderId: ORDER.id,
      milestoneId: "ms_partial_a",
      amountKobo: 3_000_000,
      allowPartial: true,
    };
    const result = await paymentProvider.releaseFunds(input);

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("RELEASE_AMOUNT_MISMATCH");
    }

    expect((await ledger()).summary.releasedKobo).toBe(0);
  });

  it("rejects a refund with no dispute even when allowPartial is requested", async () => {
    await seedScenario();

    const result = await paymentProvider.refundDispute({
      disputeId: "dis_missing",
      reviewerId: REVIEWER_ID,
      amountKobo: 1_000_000,
      reason: "No dispute.",
      allowPartial: true,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_NOT_FOUND");
    }

    expect((await ledger()).summary.refundedKobo).toBe(0);
  });

  it("rejects a partial release that does not match the stored pending decision", async () => {
    await seedScenario(withPendingSplit());

    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      amountKobo: 3_000_000,
      reference: `pay_dispute_${DISPUTE_ID}_release`,
      idempotencyKey: `dispute:${DISPUTE_ID}:release`,
      allowPartial: true,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_PARTIAL_NOT_ALLOWED");
    }

    expect((await ledger()).summary.releasedKobo).toBe(0);
  });

  it("rejects a partial refund that does not match the stored pending decision", async () => {
    await seedScenario(withPendingSplit());

    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      amountKobo: 1_000_000,
      reason: "Wrong amount.",
      reference: `pay_refund_${DISPUTE_ID}`,
      idempotencyKey: `dispute:${DISPUTE_ID}:refund`,
      allowPartial: true,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_PARTIAL_NOT_ALLOWED");
    }

    expect((await ledger()).summary.refundedKobo).toBe(0);
  });

  it("rejects a partial release with no stored decision in progress", async () => {
    await seedScenario();

    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      amountKobo: 3_000_000,
      reference: `pay_dispute_${DISPUTE_ID}_release`,
      idempotencyKey: `dispute:${DISPUTE_ID}:release`,
      allowPartial: true,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_PARTIAL_NOT_ALLOWED");
    }

    expect((await ledger()).summary.releasedKobo).toBe(0);
  });

  it("rejects a partial refund with no stored decision in progress", async () => {
    await seedScenario();

    const result = await paymentProvider.refundDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      amountKobo: 1_000_000,
      reason: "No stored decision.",
      reference: `pay_refund_${DISPUTE_ID}`,
      idempotencyKey: `dispute:${DISPUTE_ID}:refund`,
      allowPartial: true,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_PARTIAL_NOT_ALLOWED");
    }

    expect((await ledger()).summary.refundedKobo).toBe(0);
  });
});
