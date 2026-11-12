import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-withdraw-pending-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as withdrawRoute } from "@/app/api/disputes/[id]/withdraw/route";
import { demoStore } from "@/server/store";

const DISPUTE_ID = "dis_1005";

function withdrawRequest(): Request {
  return new Request(
    `http://localhost/api/disputes/${DISPUTE_ID}/withdraw`,
    { method: "POST" },
  );
}

function withdrawContext(): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id: DISPUTE_ID }) };
}

beforeEach(async () => {
  auth.getSessionUser.mockReset();
  auth.getSessionUser.mockResolvedValue({
    id: "usr_buyer_chiamaka",
    role: "buyer",
    businessId: "biz_amara",
    realm: "demo",
    createdAt: "2026-11-06T12:00:00.000Z",
  });
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

// Retained for Block 10: a real provider may leave an attempt pending while an
// external payment finishes, so withdrawal must stay blocked until that stored
// decision is completed or rolled back.
describe("withdrawing a dispute while a decision is in progress", () => {
  it("rejects a withdrawal when a pending decision exists even with no leg done", async () => {
    const dispute = await demoStore.getDispute(DISPUTE_ID) as Dispute;

    await demoStore.updateDispute({
      ...dispute,
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
      pendingDecision: {
        outcome: "split",
        amountKobo: 9_000_000,
        releaseKobo: 4_500_000,
        refundKobo: 4_500_000,
        explanation: "A decision is being saved.",
        reviewerId: "usr_reviewer_kemi",
        startedAt: "2026-11-08T12:00:00.000Z",
        releaseLeg: {
          reference: `pay_dispute_${DISPUTE_ID}_release`,
          idempotencyKey: `dispute:${DISPUTE_ID}:release`,
          amountKobo: 4_500_000,
          done: false,
        },
        refundLeg: {
          reference: `pay_refund_${DISPUTE_ID}`,
          idempotencyKey: `dispute:${DISPUTE_ID}:refund`,
          amountKobo: 4_500_000,
          done: false,
        },
      },
      },
      dispute.version,
    );

    const response = await withdrawRoute(withdrawRequest(), withdrawContext());

    expect(response.status).toBe(409);
    const body = (await response.json()) as { code: string; error: string };
    expect(body.code).toBe("DISPUTE_DECISION_IN_PROGRESS");
    expect(body.error).toMatch(/already in progress/i);

    const stored = await demoStore.getDispute(DISPUTE_ID) as Dispute;
    const order = await demoStore.getOrder(stored.orderId) as Order;
    expect(stored.status).toBe("under_review");
    expect(order.status).toBe("disputed");
  });
});
