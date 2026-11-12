import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-block7-journey-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { GET as listDisputesRoute } from "@/app/api/disputes/route";
import { GET as getDisputeRoute } from "@/app/api/disputes/[id]/route";
import { POST as decideRoute } from "@/app/api/disputes/[id]/decide/route";
import { POST as evidenceRoute } from "@/app/api/disputes/[id]/evidence/route";
import { POST as takeRoute } from "@/app/api/disputes/[id]/take/route";
import { POST as openDisputeRoute } from "@/app/api/orders/[id]/disputes/route";
import { getOrderPaymentLedger } from "@/server/payments";
import { demoStore } from "@/server/store";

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

async function openDispute(
  body: Record<string, unknown> = {
    reasonCategory: "work_not_delivered",
    description: "The remaining work was not delivered.",
  },
): Promise<string> {
  const response = await openDisputeRoute(
    jsonRequest(`/api/orders/${ORDER_ID}/disputes`, body),
    context(ORDER_ID),
  );

  expect(response.status).toBe(201);
  const payload = (await response.json()) as { dispute: { id: string } };

  return payload.dispute.id;
}

async function addEvidence(
  disputeId: string,
  user: typeof buyer,
  description: string,
): Promise<void> {
  auth.getSessionUser.mockResolvedValue(user);
  const response = await evidenceRoute(
    jsonRequest(`/api/disputes/${disputeId}/evidence`, { description }),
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
  const response = await decideRoute(
    jsonRequest(`/api/disputes/${disputeId}/decide`, body),
    context(disputeId),
  );

  return response;
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  auth.getSessionUser.mockReset();
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

describe("Block 7 journey: buyer opens and the reviewer releases", () => {
  it("completes the order and balances the ledger after both sides add evidence", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    const disputeId = await openDispute();

    await addEvidence(disputeId, buyer, "The buyer's account of the work.");
    await addEvidence(disputeId, seller, "The seller's account of the work.");
    await takeCase(disputeId);

    const response = await decide(disputeId, {
      action: "release",
      amountKobo: 6_000_000,
      explanation: "The seller delivered the agreed work.",
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      dispute: { status: string; outcome: string };
      order: { status: string };
    };
    expect(body.order.status).toBe("completed");
    expect(body.dispute.status).toBe("resolved_seller");
    expect(body.dispute.outcome).toBe("seller_upheld");

    const ledger = await getOrderPaymentLedger(ORDER_ID);
    expect(ledger.summary).toEqual({
      fundedKobo: 9_500_000,
      releasedKobo: 9_500_000,
      refundedKobo: 0,
      heldKobo: 0,
    });
    expect(ledger.summary.fundedKobo).toBe(
      ledger.summary.releasedKobo +
        ledger.summary.refundedKobo +
        ledger.summary.heldKobo,
    );
  });
});

describe("Block 7 journey: seller opens and the reviewer refunds", () => {
  it("cancels the order and keeps the earlier release, refund and zero held", async () => {
    auth.getSessionUser.mockResolvedValue(seller);
    const disputeId = await openDispute({
      reasonCategory: "buyer_unresponsive",
      description: "The buyer did not respond to the final fitting.",
    });

    await addEvidence(disputeId, buyer, "The buyer's account of the fitting.");
    await takeCase(disputeId);

    const response = await decide(disputeId, {
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller could not complete the remaining milestone.",
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      dispute: { status: string; outcome: string };
      order: { status: string };
    };
    expect(body.order.status).toBe("cancelled");
    expect(body.dispute.status).toBe("resolved_buyer");
    expect(body.dispute.outcome).toBe("buyer_upheld");

    const ledger = await getOrderPaymentLedger(ORDER_ID);
    expect(ledger.summary).toEqual({
      fundedKobo: 9_500_000,
      releasedKobo: 3_500_000,
      refundedKobo: 6_000_000,
      heldKobo: 0,
    });
    expect(
      ledger.entries.map((entry) => entry.type),
    ).toEqual(["funded", "released", "refunded"]);
  });
});

describe("Block 7 journey: split that adds up exactly", () => {
  it("releases and refunds the held balance across two legs", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    const disputeId = await openDispute();

    await addEvidence(disputeId, seller, "The seller's account.");
    await takeCase(disputeId);

    const response = await decide(disputeId, {
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      dispute: { status: string };
      order: { status: string };
    };
    expect(body.order.status).toBe("completed");
    expect(body.dispute.status).toBe("resolved_split");

    const ledger = await getOrderPaymentLedger(ORDER_ID);
    expect(ledger.summary).toEqual({
      fundedKobo: 9_500_000,
      releasedKobo: 7_500_000,
      refundedKobo: 2_000_000,
      heldKobo: 0,
    });
    expect(
      ledger.entries.filter((entry) => entry.type === "released"),
    ).toHaveLength(2);
    expect(
      ledger.entries.filter((entry) => entry.type === "refunded"),
    ).toHaveLength(1);
  });
});

describe("Block 7 access proof", () => {
  it("lists a dispute only for its parties and reviewers", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    const disputeId = await openDispute();

    const buyerList = (await (
      await listDisputesRoute()
    ).json()) as Array<{ id: string }>;
    expect(buyerList.map((item) => item.id)).toContain(disputeId);

    auth.getSessionUser.mockResolvedValue({
      id: "usr_buyer_david",
      role: "buyer",
      businessId: null,
      realm: "demo",
      createdAt: "2026-11-06T12:00:00.000Z",
    });
    const unrelatedList = (await (
      await listDisputesRoute()
    ).json()) as Array<{ id: string }>;
    expect(unrelatedList.map((item) => item.id)).not.toContain(disputeId);

    auth.getSessionUser.mockResolvedValue(reviewer);
    const reviewerList = (await (
      await listDisputesRoute()
    ).json()) as Array<{ id: string }>;
    expect(reviewerList.map((item) => item.id)).toContain(disputeId);
  });

  it("hides the dispute from an unrelated user", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    const disputeId = await openDispute();

    auth.getSessionUser.mockResolvedValue({
      id: "usr_buyer_david",
      role: "buyer",
      businessId: null,
      realm: "demo",
      createdAt: "2026-11-06T12:00:00.000Z",
    });

    const response = await getDisputeRoute(
      new Request(`http://localhost/api/disputes/${disputeId}`),
      context(disputeId),
    );

    expect(response.status).toBe(403);
  });
});
