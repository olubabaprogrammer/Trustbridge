import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, DisputeEvidenceItem, Order } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-decision-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as decideRoute } from "@/app/api/disputes/[id]/decide/route";
import { POST as withdrawRoute } from "@/app/api/disputes/[id]/withdraw/route";
import { getOrderPaymentLedger, paymentProvider } from "@/server/payments";
import { decideDispute } from "@/server/disputes";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";
const REVIEWER_ID = "usr_reviewer_kemi";

const BUYER = {
  id: "usr_buyer_chiamaka",
  role: "buyer",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2026-11-06T12:00:00.000Z",
};

const SELLER = {
  id: "usr_seller_amara",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2026-11-06T12:00:00.000Z",
};

const REVIEWER = {
  id: REVIEWER_ID,
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-11-06T12:00:00.000Z",
};

const ORDER = {
  id: "ord_decide",
  reference: "TB-DECIDE-9003",
  buyerId: BUYER.id,
  sellerId: SELLER.id,
  businessId: "biz_amara",
  title: "Decision flow test order",
  description: "Reviewer decision flow.",
  quantity: 1,
  totalAmountKobo: 6_000_000,
  currency: "NGN",
  status: "disputed",
  version: 1,
  realm: "demo",
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-06T12:00:00.000Z",
  agreement: {
    id: "agr_decide",
    orderId: "ord_decide",
    acceptanceCriteria: "The agreed work is delivered.",
    cancellationTerms: "Cancel before funding.",
    refundTerms: "Unapproved milestones are refunded.",
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    createdBySellerAt: "2026-10-01T00:00:00.000Z",
    acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
    milestones: [
      {
        id: "ms_decide_a",
        agreementId: "agr_decide",
        orderId: "ord_decide",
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

function responderEvidence(): DisputeEvidenceItem {
  return {
    id: "evi_decide_seller",
    disputeId: "dis_decide",
    orderId: ORDER.id,
    milestoneId: null,
    submittedBy: SELLER.id,
    submittedByRole: "seller",
    description: "The seller's side of the story.",
    url: null,
    isClaim: true,
    createdAt: "2026-11-07T10:00:00.000Z",
  };
}

async function seedScenario(
  overrides: Partial<Dispute> = {},
  { funded = true, evidence = true }: { funded?: boolean; evidence?: boolean } = {},
): Promise<void> {
  await demoStore.createOrder(ORDER);
  await demoStore.createDispute({
    id: "dis_decide",
    orderId: ORDER.id,
    milestoneId: null,
    raisedBy: BUYER.id,
    assignedReviewerId: REVIEWER_ID,
    reasonCategory: "work_not_delivered",
    description: "The work was not delivered.",
    status: "under_review",
    responseDeadlineAt: "2026-11-13T12:00:00.000Z",
    heldAtOpeningKobo: 6_000_000,
    evidence: evidence ? [responderEvidence()] : [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-06T12:00:00.000Z",
    updatedAt: "2026-11-06T12:00:00.000Z",
    resolvedAt: null,
    ...overrides,
  });

  if (!funded) {
    return;
  }

  await demoStore.createPayment({
    id: "pay_decide_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funding",
    amountKobo: 6_000_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_decide_funding",
    eventId: "evt_decide_funding",
    simulated: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: "led_decide_funding",
    paymentReference: "pay_decide_funding",
    orderId: ORDER.id,
    milestoneId: null,
    type: "funded",
    amountKobo: 6_000_000,
    idempotencyKey: "funding:pay_decide_funding",
    createdAt: "2026-11-01T00:00:00.000Z",
  });
}

function decideRequest(body: unknown): Request {
  return new Request("http://localhost/api/disputes/dis_decide/decide", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function decideContext(): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id: "dis_decide" }) };
}

function withdrawRequest(id: string): Request {
  return new Request(`http://localhost/api/disputes/${id}/withdraw`, {
    method: "POST",
  });
}

function withdrawContext(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

async function ledgerFor() {
  return getOrderPaymentLedger(ORDER.id);
}

async function trustFor(orderId: string) {
  return (await demoStore.getSellerTrustEvents()).filter(
    (event) => event.orderId === orderId,
  );
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  auth.getSessionUser.mockReset();
  auth.getSessionUser.mockResolvedValue(REVIEWER);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
  await seedScenario();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("reviewer decision flow", () => {
  it("releases to the seller through the route and records the final decision", async () => {
    const response = await decideRoute(
      decideRequest({
        action: "release",
        amountKobo: 6_000_000,
        explanation: "The seller delivered the agreed work.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      dispute: Dispute;
      order: Order;
    };

    expect(body.dispute.status).toBe("resolved_seller");
    expect(body.dispute.outcome).toBe("seller_upheld");
    expect(body.dispute.decision?.explanation).toBe(
      "The seller delivered the agreed work.",
    );
    expect(body.order.status).toBe("completed");
    expect((await ledgerFor()).summary).toEqual({
      fundedKobo: 6_000_000,
      releasedKobo: 6_000_000,
      refundedKobo: 0,
      heldKobo: 0,
    });
    expect(
      (await ledgerFor()).entries.filter((entry) => entry.type === "released"),
    ).toHaveLength(1);
    expect(await trustFor(ORDER.id)).toEqual([
      expect.objectContaining({
        kind: "dispute",
        outcome: "seller_upheld",
        sourceKey: "dispute:dis_decide:outcome",
      }),
    ]);
  });

  it("refunds the buyer through the route and cancels the order", async () => {
    const response = await decideRoute(
      decideRequest({
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "The seller did not deliver the agreed work.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      dispute: Dispute;
      order: Order;
    };

    expect(body.dispute.status).toBe("resolved_buyer");
    expect(body.dispute.outcome).toBe("buyer_upheld");
    expect(body.order.status).toBe("cancelled");
    expect((await ledgerFor()).summary).toEqual({
      fundedKobo: 6_000_000,
      releasedKobo: 0,
      refundedKobo: 6_000_000,
      heldKobo: 0,
    });
    expect(await trustFor(ORDER.id)).toEqual([
      expect.objectContaining({
        kind: "dispute",
        outcome: "buyer_upheld",
        sourceKey: "dispute:dis_decide:outcome",
      }),
    ]);
  });

  it("splits the held amount that adds up exactly", async () => {
    const response = await decideRoute(
      decideRequest({
        action: "split",
        amountKobo: 6_000_000,
        releaseKobo: 4_000_000,
        refundKobo: 2_000_000,
        explanation: "Both sides share responsibility.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { dispute: Dispute };

    expect(body.dispute.status).toBe("resolved_split");
    expect(body.dispute.decision?.releaseKobo).toBe(4_000_000);
    expect(body.dispute.decision?.refundKobo).toBe(2_000_000);
    expect((await ledgerFor()).summary).toEqual({
      fundedKobo: 6_000_000,
      releasedKobo: 4_000_000,
      refundedKobo: 2_000_000,
      heldKobo: 0,
    });
    expect(await trustFor(ORDER.id)).toEqual([
      expect.objectContaining({
        kind: "dispute",
        outcome: "split",
        sourceKey: "dispute:dis_decide:outcome",
      }),
    ]);
  });

  it("rejects a split that does not add up before moving any money", async () => {
    const response = await decideRoute(
      decideRequest({
        action: "split",
        amountKobo: 6_000_000,
        releaseKobo: 4_000_000,
        refundKobo: 1_000_000,
        explanation: "This does not add up.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_AMOUNT_MISMATCH");
    expect((await ledgerFor()).summary).toEqual({
      fundedKobo: 6_000_000,
      releasedKobo: 0,
      refundedKobo: 0,
      heldKobo: 6_000_000,
    });
  });

  it("rejects a decision before the responder evidence or deadline", async () => {
    await demoStore.reset("2026-11-06T12:00:00.000Z");
    await seedScenario(
      { responseDeadlineAt: "2999-01-01T00:00:00.000Z" },
      { evidence: false },
    );

    const response = await decideRoute(
      decideRequest({
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "Too early.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_RESPONSE_DEADLINE_PENDING");
    expect((await ledgerFor()).summary.releasedKobo).toBe(0);
    expect((await ledgerFor()).summary.refundedKobo).toBe(0);
  });

  it("rejects a second decision with the already-decided message", async () => {
    const first = await decideRoute(
      decideRequest({
        action: "release",
        amountKobo: 6_000_000,
        explanation: "The seller delivered the agreed work.",
      }),
      decideContext(),
    );
    const second = await decideRoute(
      decideRequest({
        action: "release",
        amountKobo: 6_000_000,
        explanation: "The seller delivered the agreed work.",
      }),
      decideContext(),
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    const body = (await second.json()) as { code: string; error: string };
    expect(body.code).toBe("DISPUTE_ALREADY_DECIDED");
    expect(body.error).toMatch(/already decided on .+\. Decisions are final\./);
    expect(
      (await ledgerFor()).entries.filter((entry) => entry.type === "released"),
    ).toHaveLength(1);
    expect(await trustFor(ORDER.id)).toHaveLength(1);
  });

  it("distinguishes not-under-review from already-decided", async () => {
    const opened = (await demoStore.getDispute("dis_decide")) as Dispute;
    await demoStore.updateDispute(
      { ...opened, status: "open" },
      opened.version,
    );

    const response = await decideRoute(
      decideRequest({
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "Not under review.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_NOT_UNDER_REVIEW");
  });

  it("rejects a buyer or seller attempting the decision", async () => {
    auth.getSessionUser.mockResolvedValue(BUYER);

    const response = await decideRoute(
      decideRequest({
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "A party decision.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(403);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a party assigned to decide their own dispute", async () => {
    const assigned = (await demoStore.getDispute("dis_decide")) as Dispute;
    await demoStore.updateDispute(
      { ...assigned, assignedReviewerId: BUYER.id },
      assigned.version,
    );

    const result = await decideDispute({
      disputeId: "dis_decide",
      reviewerId: BUYER.id,
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "I am the buyer.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("ACTOR_NOT_PARTY");
    }

    expect((await ledgerFor()).summary.refundedKobo).toBe(0);
  });

  it("rejects a reviewer who is not assigned to the case", async () => {
    const reassigned = (await demoStore.getDispute("dis_decide")) as Dispute;
    await demoStore.updateDispute(
      { ...reassigned, assignedReviewerId: "usr_reviewer_tunde" },
      reassigned.version,
    );

    const response = await decideRoute(
      decideRequest({
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "Not my case.",
      }),
      decideContext(),
    );

    expect(response.status).toBe(403);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_REVIEWER_MISMATCH");
  });

  it("requires an explanation of 1 to 2000 characters", async () => {
    const empty = await decideRoute(
      decideRequest({
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "   ",
      }),
      decideContext(),
    );
    const tooLong = await decideRoute(
      decideRequest({
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "x".repeat(2001),
      }),
      decideContext(),
    );

    expect(empty.status).toBe(400);
    expect(((await empty.json()) as { code: string }).code).toBe(
      "DISPUTE_EXPLANATION_REQUIRED",
    );
    expect(tooLong.status).toBe(400);
    expect(((await tooLong.json()) as { code: string }).code).toBe(
      "DISPUTE_EXPLANATION_TOO_LONG",
    );
  });
});

describe("decision retry safety", () => {
  it("rolls back the refund when the order save fails", async () => {
    const originalTransaction = demoStore.transaction.bind(demoStore);
    const spy = vi
      .spyOn(demoStore, "transaction")
      .mockImplementationOnce(async (work) =>
        originalTransaction(async (tx) =>
          work({
            ...tx,
            updateOrder: async () => {
              throw new Error("forced order save failure");
            },
          } as typeof tx),
        ),
      );

    const first = await decideDispute({
      disputeId: "dis_decide",
      reviewerId: REVIEWER_ID,
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller did not deliver.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(first.ok).toBe(false);

    if (!first.ok) {
      expect(first.code).toBe("DISPUTE_SAVE_FAILED");
    }

    expect((await ledgerFor()).summary.refundedKobo).toBe(0);
    expect((await ledgerFor()).summary.heldKobo).toBe(6_000_000);
    expect((await demoStore.getDispute("dis_decide"))?.status).toBe("under_review");
    expect((await demoStore.getDispute("dis_decide"))?.decision).toBeNull();
    expect(
      (await demoStore.getDispute("dis_decide"))?.pendingDecision ?? null,
    ).toBeNull();
    expect(
      await demoStore.getDisputeDecisionAttempt("dis_decide"),
    ).toBeNull();
    expect(await trustFor(ORDER.id)).toHaveLength(0);
    expect((await demoStore.getOrder(ORDER.id))?.status).toBe("disputed");

    spy.mockRestore();

    const retry = await decideDispute({
      disputeId: "dis_decide",
      reviewerId: REVIEWER_ID,
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller did not deliver.",
      now: "2026-11-08T12:05:00.000Z",
    });

    expect(retry.ok).toBe(true);
    expect((await demoStore.getOrder(ORDER.id))?.status).toBe("cancelled");
    expect((await demoStore.getDispute("dis_decide"))?.status).toBe("resolved_buyer");
    expect(
      (await ledgerFor()).entries.filter((entry) => entry.type === "refunded"),
    ).toHaveLength(1);
    expect((await ledgerFor()).summary.heldKobo).toBe(0);
  });

  it("rolls back the first leg when the second leg fails", async () => {
    const refundSpy = vi
      .spyOn(paymentProvider, "refundDispute")
      .mockResolvedValueOnce({
        ok: false,
        code: "RELEASE_EVENT_REJECTED",
        message: "forced refund leg failure",
      });

    const first = await decideDispute({
      disputeId: "dis_decide",
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(first.ok).toBe(false);
    expect((await ledgerFor()).summary.releasedKobo).toBe(0);
    expect((await ledgerFor()).summary.refundedKobo).toBe(0);
    expect((await ledgerFor()).summary.heldKobo).toBe(6_000_000);
    expect(
      (await demoStore.getDispute("dis_decide"))?.pendingDecision ?? null,
    ).toBeNull();
    expect(
      await demoStore.getDisputeDecisionAttempt("dis_decide"),
    ).toBeNull();
    expect((await demoStore.getOrder(ORDER.id))?.status).toBe("disputed");
    expect(await trustFor(ORDER.id)).toHaveLength(0);

    refundSpy.mockRestore();

    const retry = await decideDispute({
      disputeId: "dis_decide",
      reviewerId: REVIEWER_ID,
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-08T12:05:00.000Z",
    });

    expect(retry.ok).toBe(true);
    expect(
      (await ledgerFor()).entries.filter((entry) => entry.type === "released"),
    ).toHaveLength(1);
    expect(
      (await ledgerFor()).entries.filter((entry) => entry.type === "refunded"),
    ).toHaveLength(1);
    expect((await ledgerFor()).summary).toEqual({
      fundedKobo: 6_000_000,
      releasedKobo: 4_000_000,
      refundedKobo: 2_000_000,
      heldKobo: 0,
    });
    expect((await demoStore.getOrder(ORDER.id))?.status).toBe("completed");
  });
});

describe("withdraw dispute route", () => {
  it("lets the opener withdraw an open dispute", async () => {
    auth.getSessionUser.mockResolvedValue(BUYER);

    const response = await withdrawRoute(
      withdrawRequest("dis_1005"),
      withdrawContext("dis_1005"),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { dispute: Dispute; order: Order };
    expect(body.dispute.status).toBe("withdrawn");
    expect(body.order.status).toBe("in_progress");
    expect(await trustFor("ord_1005")).toEqual([
      expect.objectContaining({
        kind: "dispute",
        outcome: "withdrawn",
        sourceKey: "dispute:dis_1005:outcome",
      }),
    ]);
  });

  it("records one withdrawal event across a repeated withdraw", async () => {
    auth.getSessionUser.mockResolvedValue(BUYER);

    const first = await withdrawRoute(
      withdrawRequest("dis_1005"),
      withdrawContext("dis_1005"),
    );
    const second = await withdrawRoute(
      withdrawRequest("dis_1005"),
      withdrawContext("dis_1005"),
    );

    expect(first.status).toBe(200);
    expect(second.status).not.toBe(200);
    expect(await trustFor("ord_1005")).toHaveLength(1);
  });

  it("rejects the counterpart and a reviewer withdrawing the dispute", async () => {
    auth.getSessionUser.mockResolvedValue(SELLER);
    const counterpart = await withdrawRoute(
      withdrawRequest("dis_1005"),
      withdrawContext("dis_1005"),
    );

    auth.getSessionUser.mockResolvedValue(REVIEWER);
    const reviewer = await withdrawRoute(
      withdrawRequest("dis_1005"),
      withdrawContext("dis_1005"),
    );

    expect(counterpart.status).toBe(403);
    expect(((await counterpart.json()) as { code: string }).code).toBe(
      "ACTOR_NOT_PARTY",
    );
    expect(reviewer.status).toBe(403);
    expect(((await reviewer.json()) as { code: string }).code).toBe(
      "NOT_ALLOWED_FOR_ROLE",
    );
  });
});
