import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-block7-break-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as decideRoute } from "@/app/api/disputes/[id]/decide/route";
import { POST as evidenceRoute } from "@/app/api/disputes/[id]/evidence/route";
import { POST as takeRoute } from "@/app/api/disputes/[id]/take/route";
import { POST as actionRoute } from "@/app/api/orders/[id]/actions/route";
import { POST as openDisputeRoute } from "@/app/api/orders/[id]/disputes/route";
import { getOrderPaymentLedger } from "@/server/payments";
import { handlePaymentEvent } from "@/server/payments/webhook";
import { decideDispute } from "@/server/disputes";
import { demoStore } from "@/server/store";
import type { Dispute, PaymentRecord } from "@/types";

const TEST_SECRET = "test-payment-webhook-secret";
const ORDER_ID = "ord_1003";

const buyer = {
  id: "usr_buyer_chiamaka",
  role: "buyer",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2026-11-06T12:00:00.000Z",
};

const seller = {
  id: "usr_seller_amara",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2026-11-06T12:00:00.000Z",
};

const reviewer = {
  id: "usr_reviewer_kemi",
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-11-06T12:00:00.000Z",
};

const unrelatedBuyer = {
  id: "usr_buyer_david",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-11-06T12:00:00.000Z",
};

function context(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

function jsonRequest(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function openDispute(): Promise<string> {
  auth.getSessionUser.mockResolvedValue(buyer);
  const response = await openDisputeRoute(
    jsonRequest(`/api/orders/${ORDER_ID}/disputes`, {
      reasonCategory: "work_not_delivered",
      description: "The remaining work was not delivered.",
    }),
    context(ORDER_ID),
  );

  expect(response.status).toBe(201);
  const body = (await response.json()) as { dispute: { id: string } };

  return body.dispute.id;
}

async function addSellerEvidence(disputeId: string): Promise<void> {
  auth.getSessionUser.mockResolvedValue(seller);
  const response = await evidenceRoute(
    jsonRequest(`/api/disputes/${disputeId}/evidence`, {
      description: "The seller's account.",
    }),
    context(disputeId),
  );

  expect(response.status).toBe(200);
}

async function takeCase(disputeId: string): Promise<void> {
  auth.getSessionUser.mockResolvedValue(reviewer);
  const response = await takeRoute(
    new Request(`http://localhost/api/disputes/${disputeId}/take`, {
      method: "POST",
    }),
    context(disputeId),
  );

  expect(response.status).toBe(200);
}

async function decide(
  disputeId: string,
  body: Record<string, unknown>,
) {
  auth.getSessionUser.mockResolvedValue(reviewer);
  return decideRoute(
    jsonRequest(`/api/disputes/${disputeId}/decide`, body),
    context(disputeId),
  );
}

async function readyCase(): Promise<string> {
  const disputeId = await openDispute();
  await addSellerEvidence(disputeId);
  await takeCase(disputeId);

  return disputeId;
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  auth.getSessionUser.mockReset();
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Block 7 break-it: decision amounts", () => {
  it("rejects a split that does not add up before any money moves", async () => {
    const disputeId = await readyCase();

    const response = await decide(disputeId, {
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 1_000_000,
      explanation: "This does not add up.",
    });

    expect(response.status).toBe(409);
    expect(((await response.json()) as { code: string }).code).toBe(
      "DISPUTE_AMOUNT_MISMATCH",
    );
    expect((await getOrderPaymentLedger(ORDER_ID)).summary).toEqual({
      fundedKobo: 9_500_000,
      releasedKobo: 3_500_000,
      refundedKobo: 0,
      heldKobo: 6_000_000,
    });
  });

  it("rejects a refund above the held balance", async () => {
    const disputeId = await readyCase();

    const response = await decide(disputeId, {
      action: "refund",
      amountKobo: 7_000_000,
      explanation: "Too much.",
    });

    expect(response.status).toBe(409);
    expect(((await response.json()) as { code: string }).code).toBe(
      "DISPUTE_AMOUNT_MISMATCH",
    );
    expect(
      (await getOrderPaymentLedger(ORDER_ID)).entries.filter(
        (entry) => entry.type === "refunded",
      ),
    ).toHaveLength(0);
  });

  it("rejects a decision before the responder evidence or deadline", async () => {
    const disputeId = await openDispute();
    await takeCase(disputeId);

    const response = await decide(disputeId, {
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "Too early.",
    });

    expect(response.status).toBe(409);
    expect(((await response.json()) as { code: string }).code).toBe(
      "DISPUTE_RESPONSE_DEADLINE_PENDING",
    );
    expect((await getOrderPaymentLedger(ORDER_ID)).summary.refundedKobo).toBe(0);
  });
});

describe("Block 7 break-it: actors and access", () => {
  it("rejects a buyer and a seller attempting the decision", async () => {
    const disputeId = await readyCase();

    auth.getSessionUser.mockResolvedValue(buyer);
    const buyerAttempt = await decideRoute(
      jsonRequest(`/api/disputes/${disputeId}/decide`, {
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "A buyer decision.",
      }),
      context(disputeId),
    );

    auth.getSessionUser.mockResolvedValue(seller);
    const sellerAttempt = await decideRoute(
      jsonRequest(`/api/disputes/${disputeId}/decide`, {
        action: "refund",
        amountKobo: 6_000_000,
        explanation: "A seller decision.",
      }),
      context(disputeId),
    );

    expect(buyerAttempt.status).toBe(403);
    expect(sellerAttempt.status).toBe(403);
    expect((await getOrderPaymentLedger(ORDER_ID)).summary.releasedKobo).toBe(3_500_000);
  });

  it("rejects a party assigned to decide their own dispute", async () => {
    const disputeId = await readyCase();
    const currentDispute = (await demoStore.getDispute(disputeId)) as Dispute;
    await demoStore.updateDispute(
      { ...currentDispute, assignedReviewerId: buyer.id },
      currentDispute.version,
    );

    const result = await decideDispute({
      disputeId,
      reviewerId: buyer.id,
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "A party decision.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("ACTOR_NOT_PARTY");
    }

    expect((await getOrderPaymentLedger(ORDER_ID)).summary.refundedKobo).toBe(0);
  });

  it("rejects an unrelated user opening a dispute", async () => {
    auth.getSessionUser.mockResolvedValue(unrelatedBuyer);

    const response = await openDisputeRoute(
      jsonRequest(`/api/orders/${ORDER_ID}/disputes`, {
        reasonCategory: "work_not_delivered",
        description: "Not my order.",
      }),
      context(ORDER_ID),
    );

    expect(response.status).toBe(403);
    expect(((await response.json()) as { code: string }).code).toBe(
      "ACTOR_NOT_PARTY",
    );
  });
});

describe("Block 7 break-it: dispute lifecycle", () => {
  it("rejects a second open dispute on the same order", async () => {
    await openDispute();

    auth.getSessionUser.mockResolvedValue(buyer);
    const second = await openDisputeRoute(
      jsonRequest(`/api/orders/${ORDER_ID}/disputes`, {
        reasonCategory: "work_not_as_agreed",
        description: "A second dispute.",
      }),
      context(ORDER_ID),
    );

    expect(second.status).toBe(400);
    expect(((await second.json()) as { code: string }).code).toBe(
      "DISPUTE_ALREADY_OPEN",
    );
  });

  it("rejects approving a milestone during a dispute", async () => {
    await openDispute();

    auth.getSessionUser.mockResolvedValue(buyer);
    const response = await actionRoute(
      jsonRequest(`/api/orders/${ORDER_ID}/actions`, {
        type: "approve_milestone",
        milestoneId: "ms_1003_2",
      }),
      context(ORDER_ID),
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as {
      code: string;
      guard?: string;
    };
    expect(body.code).toBe("GUARD_FAILED");
    expect(body.guard).toBe("DISPUTE_OPEN");
  });

  it("rejects confirming delivery during a dispute", async () => {
    const order = await demoStore.getOrder("ord_1004");

    if (!order) {
      throw new Error("ord_1004 is missing");
    }

    await demoStore.updateOrder(
      { ...order, status: "disputed" },
      order.version,
    );

    auth.getSessionUser.mockResolvedValue({
      id: "usr_buyer_david",
      role: "buyer",
      businessId: null,
      realm: "demo",
      createdAt: "2026-11-06T12:00:00.000Z",
    });
    const response = await actionRoute(
      jsonRequest("/api/orders/ord_1004/actions", {
        type: "confirm_delivery",
      }),
      context("ord_1004"),
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as {
      code: string;
      guard?: string;
    };
    expect(body.code).toBe("GUARD_FAILED");
    expect(body.guard).toBe("DISPUTE_OPEN");
  });

  it("rejects deciding twice with the already-decided message", async () => {
    const disputeId = await readyCase();

    const first = await decide(disputeId, {
      action: "release",
      amountKobo: 6_000_000,
      explanation: "The seller delivered the agreed work.",
    });
    const second = await decide(disputeId, {
      action: "release",
      amountKobo: 6_000_000,
      explanation: "The seller delivered the agreed work.",
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    const body = (await second.json()) as { code: string; error: string };
    expect(body.code).toBe("DISPUTE_ALREADY_DECIDED");
    expect(body.error).toMatch(/already decided on .+\. Decisions are final\./);
    expect(
      (await getOrderPaymentLedger(ORDER_ID)).entries.filter(
        (entry) => entry.type === "released",
      ),
    ).toHaveLength(2);
  });
});

describe("Block 7 break-it: payment events and retries", () => {
  it("rejects a forged refund event and writes no ledger entry", async () => {
    const payment: PaymentRecord = await demoStore.createPayment({
      id: "pay_refund_forged",
      orderId: ORDER_ID,
      milestoneId: null,
      type: "refund",
      amountKobo: 6_000_000,
      currency: "NGN",
      status: "pending",
      reference: "pay_refund_forged",
      eventId: null,
      simulated: true,
      createdAt: "2026-11-08T12:00:00.000Z",
    });
    const rawBody = JSON.stringify({
      eventId: "evt_forged_refund",
      paymentReference: payment.reference,
      type: "refund.succeeded",
      amountKobo: payment.amountKobo,
      currency: payment.currency,
      timestamp: new Date().toISOString(),
    });

    const result = await handlePaymentEvent({
      rawBody,
      signature: "forged-signature",
    });

    expect(result.status).toBe(401);
    expect(
      (await getOrderPaymentLedger(ORDER_ID)).entries.filter(
        (entry) => entry.type === "refunded",
      ),
    ).toHaveLength(0);
  });

  it("rolls back the refund when the order save fails and retries once", async () => {
    const disputeId = await readyCase();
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

    const first = await decide(disputeId, {
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller did not deliver.",
    });

    expect(first.status).toBe(500);
    expect(((await first.json()) as { code: string }).code).toBe(
      "DISPUTE_SAVE_FAILED",
    );
    expect(
      (await getOrderPaymentLedger(ORDER_ID)).entries.filter(
        (entry) => entry.type === "refunded",
      ),
    ).toHaveLength(0);
    expect((await getOrderPaymentLedger(ORDER_ID)).summary.heldKobo).toBe(
      6_000_000,
    );
    expect((await demoStore.getOrder(ORDER_ID))?.status).toBe("disputed");
    expect((await demoStore.getDispute(disputeId))?.status).toBe(
      "under_review",
    );
    expect(
      (await demoStore.getDispute(disputeId))?.decision ?? null,
    ).toBeNull();
    expect(
      (await demoStore.getDispute(disputeId))?.pendingDecision ?? null,
    ).toBeNull();
    expect(await demoStore.getDisputeDecisionAttempt(disputeId)).toBeNull();

    spy.mockRestore();

    const retry = await decide(disputeId, {
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller did not deliver.",
    });

    expect(retry.status).toBe(200);
    expect((await demoStore.getOrder(ORDER_ID))?.status).toBe("cancelled");
    expect(
      (await getOrderPaymentLedger(ORDER_ID)).entries.filter(
        (entry) => entry.type === "refunded",
      ),
    ).toHaveLength(1);
    expect((await getOrderPaymentLedger(ORDER_ID)).summary.heldKobo).toBe(0);
  });
});
