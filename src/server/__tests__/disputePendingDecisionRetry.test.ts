import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order } from "@/types";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-pending-retry-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { getOrderPaymentLedger, paymentProvider } from "@/server/payments";
import { decideDispute } from "@/server/disputes";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";
const REVIEWER_ID = "usr_reviewer_kemi";
const BUYER_ID = "usr_buyer_chiamaka";
const SELLER_ID = "usr_seller_amara";

const ORDER = {
  id: "ord_pending",
  reference: "TB-PENDING-9004",
  buyerId: BUYER_ID,
  sellerId: SELLER_ID,
  businessId: "biz_amara",
  title: "Pending decision retry order",
  description: "Stored decision must be the only one that can finish.",
  quantity: 1,
  totalAmountKobo: 6_000_000,
  currency: "NGN",
  status: "disputed",
  version: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  agreement: {
    id: "agr_pending",
    orderId: "ord_pending",
    acceptanceCriteria: "The agreed work is delivered.",
    cancellationTerms: "Cancel before funding.",
    refundTerms: "Unapproved milestones are refunded.",
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    createdBySellerAt: "2026-10-01T00:00:00.000Z",
    acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
    milestones: [
      {
        id: "ms_pending_a",
        agreementId: "agr_pending",
        orderId: "ord_pending",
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
  id: "dis_pending",
  orderId: ORDER.id,
  milestoneId: null,
  raisedBy: BUYER_ID,
  assignedReviewerId: REVIEWER_ID,
  reasonCategory: "work_not_delivered",
  description: "The work was not delivered.",
  status: "under_review",
  responseDeadlineAt: "2026-11-13T12:00:00.000Z",
  heldAtOpeningKobo: 6_000_000,
  evidence: [
    {
      id: "evi_pending_seller",
      disputeId: "dis_pending",
      orderId: ORDER.id,
      milestoneId: null,
      submittedBy: SELLER_ID,
      submittedByRole: "seller",
      description: "The seller's side of the story.",
      url: null,
      isClaim: true,
      createdAt: "2026-11-07T10:00:00.000Z",
    },
  ],
  decision: null,
  outcome: null,
  version: 1,
  createdAt: "2026-11-06T12:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  resolvedAt: null,
};

async function seedScenario(): Promise<void> {
  await demoStore.createOrder(ORDER);
  await demoStore.createDispute(DISPUTE);
  await demoStore.createPayment({
    id: "pay_pending_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funding",
    amountKobo: 6_000_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_pending_funding",
    eventId: "evt_pending_funding",
    simulated: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: "led_pending_funding",
    paymentReference: "pay_pending_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funded",
    amountKobo: 6_000_000,
    idempotencyKey: "funding:pay_pending_funding",
    createdAt: "2026-11-01T00:00:00.000Z",
  });
}

async function ledger() {
  return getOrderPaymentLedger(ORDER.id);
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
  await seedScenario();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a stored pending decision can only be finished with its own amounts", () => {
  it("rejects a retry with a different action and moves no further money", async () => {
    const refundSpy = vi
      .spyOn(paymentProvider, "refundDispute")
      .mockResolvedValueOnce({
        ok: false,
        code: "RELEASE_EVENT_REJECTED",
        message: "forced refund leg failure",
      });

    const started = await decideDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(started.ok).toBe(false);
    expect((await ledger()).summary.releasedKobo).toBe(4_000_000);
    expect((await ledger()).summary.refundedKobo).toBe(0);

    refundSpy.mockRestore();

    const differentAction = await decideDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      action: "release",
      amountKobo: 6_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:05:00.000Z",
    });

    expect(differentAction.ok).toBe(false);

    if (!differentAction.ok) {
      expect(differentAction.code).toBe("DISPUTE_DECISION_IN_PROGRESS");
      expect(differentAction.message).toContain("already in progress");
    }

    expect((await ledger()).summary.releasedKobo).toBe(4_000_000);
    expect((await ledger()).summary.refundedKobo).toBe(0);
  });

  it("rejects a retry with different split amounts and moves no further money", async () => {
    const refundSpy = vi
      .spyOn(paymentProvider, "refundDispute")
      .mockResolvedValueOnce({
        ok: false,
        code: "RELEASE_EVENT_REJECTED",
        message: "forced refund leg failure",
      });

    await decideDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:00:00.000Z",
    });

    refundSpy.mockRestore();

    const differentAmounts = await decideDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 3_000_000,
      refundKobo: 3_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:05:00.000Z",
    });

    expect(differentAmounts.ok).toBe(false);

    if (!differentAmounts.ok) {
      expect(differentAmounts.code).toBe("DISPUTE_DECISION_IN_PROGRESS");
    }

    expect((await ledger()).summary.releasedKobo).toBe(4_000_000);
    expect((await ledger()).summary.refundedKobo).toBe(0);
  });

  it("finishes the stored decision on a matching retry", async () => {
    const refundSpy = vi
      .spyOn(paymentProvider, "refundDispute")
      .mockResolvedValueOnce({
        ok: false,
        code: "RELEASE_EVENT_REJECTED",
        message: "forced refund leg failure",
      });

    await decideDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:00:00.000Z",
    });

    refundSpy.mockRestore();

    const retry = await decideDispute({
      disputeId: DISPUTE.id,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:05:00.000Z",
    });

    expect(retry.ok).toBe(true);
    expect((await ledger()).summary).toEqual({
      fundedKobo: 6_000_000,
      releasedKobo: 4_000_000,
      refundedKobo: 2_000_000,
      heldKobo: 0,
    });
  });
});
