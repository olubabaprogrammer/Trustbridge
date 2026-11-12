import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MilestoneStatus, Order, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-approval-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as orderAction } from "@/app/api/orders/[id]/actions/route";
import { summarizeLedgerEntries } from "@/server/payments/ledger";
import { closeAllDemoStores, demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";
const orderId = "ord_1003";
const milestoneId = "ms_1003_2";

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

function routeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

function actionRequest(body: unknown): Request {
  return new Request(`http://localhost/api/orders/${orderId}/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function performAction(body: unknown) {
  return orderAction(actionRequest(body), routeContext(orderId));
}

async function setMilestoneStatus(status: MilestoneStatus) {
  const order = await demoStore.getOrder(orderId);

  if (!order?.agreement) {
    throw new Error("Expected the seeded order to have an agreement.");
  }

  const updated: Order = {
    ...order,
    agreement: {
      ...order.agreement,
      milestones: order.agreement.milestones.map((milestone) =>
        milestone.id === milestoneId
          ? {
              ...milestone,
              status,
              submittedAt: null,
              approvedAt: null,
            }
          : milestone,
      ),
    },
  };

  await demoStore.updateOrder(updated, order.version);
}

async function releasedEntries() {
  return (await demoStore.getLedgerEntries()).filter(
      (entry) =>
        entry.orderId === orderId &&
        entry.milestoneId === milestoneId &&
        entry.type === "released",
    );
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await closeAllDemoStores();
});

describe("milestone changes and approval", () => {
  it("runs submit -> request changes -> resubmit -> approve with both evidence rows", async () => {
    await setMilestoneStatus("pending");
    auth.getSessionUser.mockResolvedValue(seller);

    const firstSubmit = await performAction({
      type: "submit_milestone",
      milestoneId,
      evidence: { note: "Evidence A" },
    });

    expect(firstSubmit.status).toBe(200);

    auth.getSessionUser.mockResolvedValue(buyer);

    const requested = await performAction({
      type: "request_milestone_changes",
      milestoneId,
      reason: "The hem is unfinished.",
    });
    const requestedBody = (await requested.json()) as {
      order: Order;
      auditEntry: { reason?: string };
    };

    expect(requested.status).toBe(200);
    expect(
      requestedBody.order.agreement?.milestones.find(
        (milestone) => milestone.id === milestoneId,
      )?.status,
    ).toBe("in_progress");
    expect(requestedBody.auditEntry.reason).toBe("The hem is unfinished.");
    expect(
      await demoStore.getEvidenceByMilestoneId(milestoneId),
    ).toHaveLength(1);

    auth.getSessionUser.mockResolvedValue(seller);

    const secondSubmit = await performAction({
      type: "submit_milestone",
      milestoneId,
      evidence: { note: "Evidence B" },
    });

    expect(secondSubmit.status).toBe(200);

    const submissions = await demoStore.getEvidenceByMilestoneId(milestoneId);

    expect(submissions).toHaveLength(2);
    expect(submissions.map((item) => item.description)).toEqual([
      "Evidence A",
      "Evidence B",
    ]);

    auth.getSessionUser.mockResolvedValue(buyer);

    const approved = await performAction({
      type: "approve_milestone",
      milestoneId,
    });
    const approvedBody = (await approved.json()) as { order: Order };

    expect(approved.status).toBe(200);
    expect(
      approvedBody.order.agreement?.milestones.find(
        (milestone) => milestone.id === milestoneId,
      )?.status,
    ).toBe("approved");
    expect(await releasedEntries()).toHaveLength(1);
    expect((await releasedEntries())[0]?.amountKobo).toBe(6_000_000);
    expect(
      summarizeLedgerEntries(
        (await demoStore.getLedgerEntries()).filter(
          (entry) => entry.orderId === orderId,
        ),
      ).heldKobo,
    ).toBe(0);
    expect(await demoStore.getEvidenceByMilestoneId(milestoneId)).toHaveLength(2);
  });

  it("rejects change requests from the seller and an unrelated buyer", async () => {
    auth.getSessionUser.mockResolvedValue(seller);

    const sellerResponse = await performAction({
      type: "request_milestone_changes",
      milestoneId,
      reason: "Seller request.",
    });
    const sellerBody = (await sellerResponse.json()) as { code?: string };

    expect(sellerResponse.status).toBe(403);
    expect(sellerBody.code).toBe("NOT_ALLOWED_FOR_ROLE");

    auth.getSessionUser.mockResolvedValue({
      ...buyer,
      id: "usr_buyer_david",
      fullName: "David Adeyemi",
      email: "david.adeyemi@example.com",
    });

    const unrelatedResponse = await performAction({
      type: "request_milestone_changes",
      milestoneId,
      reason: "Unrelated buyer request.",
    });
    const unrelatedBody = (await unrelatedResponse.json()) as {
      code?: string;
    };

    expect(unrelatedResponse.status).toBe(403);
    expect(unrelatedBody.code).toBe("ACTOR_NOT_PARTY");
    expect(
      (await demoStore.getOrder(orderId))?.agreement?.milestones.find(
          (milestone) => milestone.id === milestoneId,
        )?.status,
    ).toBe("submitted");
  });

  it("releases only once when two approvals are sent at the same time", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const [first, second] = await Promise.all([
      performAction({ type: "approve_milestone", milestoneId }),
      performAction({ type: "approve_milestone", milestoneId }),
    ]);

    expect([first.status, second.status]).toEqual(
      expect.arrayContaining([200]),
    );
    expect(first.status === 200 || first.status === 409).toBe(true);
    expect(second.status === 200 || second.status === 409).toBe(true);
    expect(await releasedEntries()).toHaveLength(1);
    expect(
      (await demoStore.getPayments()).filter(
          (payment) =>
            payment.orderId === orderId &&
            payment.milestoneId === milestoneId &&
            payment.type === "milestone_release",
        ),
    ).toHaveLength(1);
    expect(
      (await demoStore.getOrder(orderId))?.agreement?.milestones.find(
          (milestone) => milestone.id === milestoneId,
        )?.status,
    ).toBe("approved");
  });

  it("retries approval without releasing twice when the first save fails", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const originalTransaction = demoStore.transaction.bind(demoStore);
    const transaction = vi
      .spyOn(demoStore, "transaction")
      .mockImplementationOnce(async (work) =>
        originalTransaction(async (tx) =>
          work({
            ...tx,
            updateOrder: async () => {
              throw new Error("Simulated save failure.");
            },
          }),
        ),
      );

    const first = await performAction({
      type: "approve_milestone",
      milestoneId,
    });
    const firstBody = (await first.json()) as { code?: string; error?: string };

    expect(first.status).toBe(500);
    expect(firstBody.code).toBe("APPROVAL_SAVE_FAILED");
    expect(firstBody.error).toContain("No money was released");
    expect(await releasedEntries()).toHaveLength(0);
    expect(
      (await demoStore.getOrder(orderId))?.agreement?.milestones.find(
          (milestone) => milestone.id === milestoneId,
        )?.status,
    ).toBe("submitted");

    transaction.mockRestore();

    const second = await performAction({
      type: "approve_milestone",
      milestoneId,
    });
    const secondBody = (await second.json()) as { order: Order };

    expect(second.status).toBe(200);
    expect(
      secondBody.order.agreement?.milestones.find(
        (milestone) => milestone.id === milestoneId,
      )?.status,
    ).toBe("approved");
    expect(await releasedEntries()).toHaveLength(1);
  });
});
