import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order } from "@/types";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-decision-atomicity-${randomUUID()}.json`,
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
const DISPUTE_ID = "dis_atomic";

const ORDER = {
  id: "ord_atomic",
  reference: "TB-ATOMIC-9005",
  buyerId: BUYER_ID,
  sellerId: SELLER_ID,
  businessId: "biz_amara",
  title: "Atomic decision order",
  description: "A decision must commit as one transaction.",
  quantity: 1,
  totalAmountKobo: 6_000_000,
  currency: "NGN",
  status: "disputed",
  realm: "demo",
  version: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  agreement: {
    id: "agr_atomic",
    orderId: "ord_atomic",
    acceptanceCriteria: "The agreed work is delivered.",
    cancellationTerms: "Cancel before funding.",
    refundTerms: "Unapproved milestones are refunded.",
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    createdBySellerAt: "2026-10-01T00:00:00.000Z",
    acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
    milestones: [
      {
        id: "ms_atomic",
        agreementId: "agr_atomic",
        orderId: "ord_atomic",
        position: 1,
        title: "Disputed milestone",
        description: "The disputed work.",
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
  id: DISPUTE_ID,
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
      id: "evi_atomic_seller",
      disputeId: DISPUTE_ID,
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

function failNthUpdateDispute(n: number) {
  let count = 0;
  const originalTransaction = demoStore.transaction.bind(demoStore);

  return vi.spyOn(demoStore, "transaction").mockImplementation(async (work) =>
    originalTransaction(async (tx) => {
      const originalUpdate = tx.updateDispute.bind(tx);

      return work({
        ...tx,
        updateDispute: async (dispute, expectedVersion) => {
          count += 1;

          if (count === n) {
            throw new Error("forced decision save failure");
          }

          return originalUpdate(dispute, expectedVersion);
        },
      } as typeof tx);
    }),
  );
}

function failTrustEventWrite() {
  const originalTransaction = demoStore.transaction.bind(demoStore);

  return vi.spyOn(demoStore, "transaction").mockImplementation(async (work) =>
    originalTransaction(async (tx) =>
      work({
        ...tx,
        appendSellerTrustEvent: async () => {
          throw new Error("forced trust event failure");
        },
      } as typeof tx),
    ),
  );
}

async function seedScenario(): Promise<void> {
  await demoStore.createOrder(ORDER);
  await demoStore.createDispute(DISPUTE);
  await demoStore.createPayment({
    id: "pay_atomic_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funding",
    amountKobo: 6_000_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_atomic_funding",
    eventId: "evt_atomic_funding",
    simulated: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: "led_atomic_funding",
    paymentReference: "pay_atomic_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funded",
    amountKobo: 6_000_000,
    idempotencyKey: "funding:pay_atomic_funding",
    createdAt: "2026-11-01T00:00:00.000Z",
  });
}

async function ledger() {
  return getOrderPaymentLedger(ORDER.id);
}

async function expectNothingDecided() {
  expect((await ledger()).summary).toEqual({
    fundedKobo: 6_000_000,
    releasedKobo: 0,
    refundedKobo: 0,
    heldKobo: 6_000_000,
  });
  expect((await demoStore.getOrder(ORDER.id))?.status).toBe("disputed");
  expect((await demoStore.getDispute(DISPUTE_ID))?.status).toBe("under_review");
  expect((await demoStore.getDispute(DISPUTE_ID))?.decision).toBeNull();
  expect(
    (await demoStore.getDispute(DISPUTE_ID))?.pendingDecision ?? null,
  ).toBeNull();
  expect(await demoStore.getDisputeDecisionAttempt(DISPUTE_ID)).toBeNull();
  expect(
    (await demoStore.getSellerTrustEvents()).filter(
      (event) => event.kind === "dispute" && event.disputeId === DISPUTE_ID,
    ),
  ).toHaveLength(0);
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
  await seedScenario();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("decideDispute atomicity", () => {
  it("rolls back both legs and the final status when the final decision save fails", async () => {
    failNthUpdateDispute(4);

    const result = await decideDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_SAVE_FAILED");
    }

    await expectNothingDecided();
  });

  it("rolls back the first leg when the second leg fails", async () => {
    vi.spyOn(paymentProvider, "refundDispute").mockResolvedValueOnce({
      ok: false,
      code: "RELEASE_EVENT_REJECTED",
      message: "forced refund leg failure",
    });

    const result = await decideDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("RELEASE_EVENT_REJECTED");
    }

    await expectNothingDecided();
  });

  it("rejects a split that does not add up before writing anything", async () => {
    const result = await decideDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 1_000_000,
      explanation: "This does not add up.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_AMOUNT_MISMATCH");
    }

    await expectNothingDecided();
  });

  it("rolls back the whole decision when the trust event cannot be written", async () => {
    failTrustEventWrite();

    const result = await decideDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller did not deliver.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_SAVE_FAILED");
    }

    await expectNothingDecided();
  });

  it("keeps the already-decided message and leaves the stored decision untouched", async () => {
    const first = await decideDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      action: "release",
      amountKobo: 6_000_000,
      explanation: "The seller delivered the agreed work.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(first.ok).toBe(true);
    const afterFirst = await ledger();
    const trustAfterFirst = (await demoStore.getSellerTrustEvents()).filter(
      (event) => event.kind === "dispute" && event.disputeId === DISPUTE_ID,
    );

    const second = await decideDispute({
      disputeId: DISPUTE_ID,
      reviewerId: REVIEWER_ID,
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "Try a different outcome.",
      now: "2026-11-08T12:05:00.000Z",
    });

    expect(second.ok).toBe(false);

    if (!second.ok) {
      expect(second.code).toBe("DISPUTE_ALREADY_DECIDED");
      expect(second.message).toMatch(
        /already decided on .+\. Decisions are final\./,
      );
    }

    expect(await ledger()).toEqual(afterFirst);
    expect(
      (await demoStore.getSellerTrustEvents()).filter(
        (event) => event.kind === "dispute" && event.disputeId === DISPUTE_ID,
      ),
    ).toEqual(trustAfterFirst);
    expect(await demoStore.getDisputeDecisionAttempt(DISPUTE_ID)).toBeNull();
    expect((await demoStore.getOrder(ORDER.id))?.status).toBe("completed");
  });
});
