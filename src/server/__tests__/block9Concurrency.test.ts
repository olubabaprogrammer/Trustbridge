import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, DisputeEvidenceItem, Order, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-concurrency-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as orderAction } from "@/app/api/orders/[id]/actions/route";
import { POST as openDisputeRoute } from "@/app/api/orders/[id]/disputes/route";
import { decideDispute } from "@/server/disputes";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";
const BUYER_ID = "usr_buyer_chiamaka";
const SELLER_ID = "usr_seller_amara";
const REVIEWER_ID = "usr_reviewer_kemi";

const BUYER: User = {
  id: BUYER_ID,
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

function actionRequest(orderId: string, body: unknown): Request {
  return new Request(`http://localhost/api/orders/${orderId}/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function disputeRequest(orderId: string): Request {
  return new Request(`http://localhost/api/orders/${orderId}/disputes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      reasonCategory: "work_not_delivered",
      description: "The remaining work was not delivered.",
    }),
  });
}

async function seedFunding(orderId: string, amountKobo = 6_000_000) {
  await demoStore.createPayment({
    id: `pay_${orderId}_funding`,
    orderId,
    milestoneId: null,
    type: "funding",
    amountKobo,
    currency: "NGN",
    status: "succeeded",
    reference: `pay_${orderId}_funding`,
    eventId: `evt_${orderId}_funding`,
    simulated: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: `led_${orderId}_funding`,
    paymentReference: `pay_${orderId}_funding`,
    orderId,
    milestoneId: null,
    type: "funded",
    amountKobo,
    idempotencyKey: `funding:pay_${orderId}_funding`,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
}

function orderFixture(
  id: string,
  status: Order["status"],
  milestones: "single" | "approval-race",
): Order {
  return {
    id,
    reference: `TB-${id.toUpperCase()}`,
    buyerId: BUYER_ID,
    sellerId: SELLER_ID,
    businessId: "biz_amara",
    title: "Concurrency order",
    description: "Concurrency test order.",
    quantity: 1,
    totalAmountKobo: 6_000_000,
    currency: "NGN",
    status,
    realm: "demo",
    version: 1,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-06T12:00:00.000Z",
    agreement: {
      id: `agr_${id}`,
      orderId: id,
      acceptanceCriteria: "The agreed work is delivered.",
      cancellationTerms: "Cancel before funding.",
      refundTerms: "Unapproved milestones are refunded.",
      deliveryDeadline: "2026-12-31T23:59:59.999Z",
      createdBySellerAt: "2026-10-01T00:00:00.000Z",
      acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
      milestones:
        milestones === "single"
          ? [
              {
                id: `ms_${id}`,
                agreementId: `agr_${id}`,
                orderId: id,
                position: 1,
                title: "Disputed milestone",
                description: "The disputed work.",
                amountKobo: 6_000_000,
                dueDate: "2026-11-05T00:00:00.000Z",
                status: "submitted",
                submittedAt: "2026-11-01T10:00:00.000Z",
                approvedAt: null,
              },
            ]
          : [
              {
                id: `ms_${id}_a`,
                agreementId: `agr_${id}`,
                orderId: id,
                position: 1,
                title: "Milestone A",
                description: "First milestone.",
                amountKobo: 3_000_000,
                dueDate: "2026-11-10T00:00:00.000Z",
                status: "submitted",
                submittedAt: "2026-11-05T10:00:00.000Z",
                approvedAt: null,
              },
              {
                id: `ms_${id}_b`,
                agreementId: `agr_${id}`,
                orderId: id,
                position: 2,
                title: "Milestone B",
                description: "Second milestone.",
                amountKobo: 3_000_000,
                dueDate: "2026-11-15T00:00:00.000Z",
                status: "pending",
                submittedAt: null,
                approvedAt: null,
              },
            ],
    },
  };
}

function responderEvidence(disputeId: string, orderId: string): DisputeEvidenceItem {
  return {
    id: `evi_${disputeId}_seller`,
    disputeId,
    orderId,
    milestoneId: null,
    submittedBy: SELLER_ID,
    submittedByRole: "seller",
    description: "The seller's side of the story.",
    url: null,
    isClaim: true,
    createdAt: "2026-11-07T10:00:00.000Z",
  };
}

async function seedDecisionScenario(): Promise<{ orderId: string; disputeId: string }> {
  const orderId = "ord_concurrent_decide";
  const disputeId = "dis_concurrent_decide";

  await demoStore.createOrder(orderFixture(orderId, "disputed", "single"));
  await seedFunding(orderId);
  const dispute: Dispute = {
    id: disputeId,
    orderId,
    milestoneId: null,
    raisedBy: BUYER_ID,
    assignedReviewerId: REVIEWER_ID,
    reasonCategory: "work_not_delivered",
    description: "The work was not delivered.",
    status: "under_review",
    responseDeadlineAt: "2026-11-13T12:00:00.000Z",
    heldAtOpeningKobo: 6_000_000,
    evidence: [responderEvidence(disputeId, orderId)],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-06T12:00:00.000Z",
    updatedAt: "2026-11-06T12:00:00.000Z",
    resolvedAt: null,
  };

  await demoStore.createDispute(dispute);
  return { orderId, disputeId };
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  auth.getSessionUser.mockReset();
  auth.getSessionUser.mockResolvedValue(BUYER);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("block 9 concurrency", () => {
  it.each([1, 2, 3, 4, 5])(
    "releases exactly once when two approvals overlap (run %i)",
    async () => {
      const milestoneId = "ms_1003_2";
      const [first, second] = await Promise.all([
        orderAction(
          actionRequest("ord_1003", {
            type: "approve_milestone",
            milestoneId,
          }),
          routeContext("ord_1003"),
        ),
        orderAction(
          actionRequest("ord_1003", {
            type: "approve_milestone",
            milestoneId,
          }),
          routeContext("ord_1003"),
        ),
      ]);
      const statuses = [first.status, second.status].sort((a, b) => a - b);

      expect(statuses).toEqual([200, 409]);

      const released = (await demoStore.getLedgerEntries()).filter(
        (entry) =>
          entry.orderId === "ord_1003" &&
          entry.milestoneId === milestoneId &&
          entry.type === "released",
      );
      const releases = (await demoStore.getPayments()).filter(
        (payment) =>
          payment.orderId === "ord_1003" &&
          payment.milestoneId === milestoneId &&
          payment.type === "milestone_release",
      );

      expect(released).toHaveLength(1);
      expect(releases).toHaveLength(1);
      expect(
        (await demoStore.getOrder("ord_1003"))?.agreement?.milestones.find(
          (milestone) => milestone.id === milestoneId,
        )?.status,
      ).toBe("approved");
    },
  );

  it.each([1, 2, 3, 4, 5])(
    "decides exactly once when two decisions overlap (run %i)",
    async () => {
      const { orderId, disputeId } = await seedDecisionScenario();
      const [first, second] = await Promise.all([
        decideDispute({
          disputeId,
          reviewerId: REVIEWER_ID,
          action: "release",
          amountKobo: 6_000_000,
          explanation: "The seller delivered the agreed work.",
          now: "2026-11-08T12:00:00.000Z",
        }),
        decideDispute({
          disputeId,
          reviewerId: REVIEWER_ID,
          action: "refund",
          amountKobo: 6_000_000,
          explanation: "The seller did not deliver.",
          now: "2026-11-08T12:00:01.000Z",
        }),
      ]);
      const results = [first, second];
      const winners = results.filter((result) => result.ok);
      const losers = results.filter((result) => !result.ok);

      expect(winners).toHaveLength(1);
      expect(losers).toHaveLength(1);

      if (losers[0] && !losers[0].ok) {
        expect(losers[0].code).toBe("DISPUTE_ALREADY_DECIDED");
      }

      expect(await demoStore.getDisputeDecisionAttempt(disputeId)).toBeNull();
      const winner = winners[0];

      if (!winner?.ok) {
        throw new Error("Expected one decision to win.");
      }

      const outcome = winner.dispute.decision?.outcome;
      const expectedEntryType =
        outcome === "buyer_upheld" ? "refunded" : "released";
      const movements = (await demoStore.getLedgerEntries()).filter(
        (entry) => entry.orderId === orderId && entry.type !== "funded",
      );

      expect(movements).toHaveLength(1);
      expect(movements[0]?.type).toBe(expectedEntryType);
      expect(movements[0]?.amountKobo).toBe(6_000_000);
      expect((await demoStore.getOrder(orderId))?.status).toBe(
        outcome === "buyer_upheld" ? "cancelled" : "completed",
      );

      const disputeEvents = (await demoStore.getSellerTrustEvents()).filter(
        (event) => event.kind === "dispute" && event.disputeId === disputeId,
      );
      expect(disputeEvents).toHaveLength(1);
    },
  );

  it.each([1, 2, 3, 4, 5])(
    "keeps an approval and dispute from both taking the full held amount (run %i)",
    async () => {
      const orderId = "ord_concurrent_race";
      await demoStore.createOrder(
        orderFixture(orderId, "in_progress", "approval-race"),
      );
      await seedFunding(orderId);

      const [approval, dispute] = await Promise.all([
        orderAction(
          actionRequest(orderId, {
            type: "approve_milestone",
            milestoneId: `ms_${orderId}_a`,
          }),
          routeContext(orderId),
        ),
        openDisputeRoute(disputeRequest(orderId), routeContext(orderId)),
      ]);

      const ledger = await demoStore.getLedgerEntries();
      const moved = ledger.filter(
        (entry) => entry.orderId === orderId && entry.type !== "funded",
      );
      const releasedKobo = moved
        .filter((entry) => entry.type === "released")
        .reduce((sum, entry) => sum + entry.amountKobo, 0);
      const storedDisputes = await demoStore.getDisputesByOrderId(orderId);

      expect(dispute.status).toBe(201);
      expect(storedDisputes).toHaveLength(1);
      expect(releasedKobo === 0 || releasedKobo === 3_000_000).toBe(true);
      expect(releasedKobo).toBeLessThanOrEqual(3_000_000);
      expect(6_000_000 - releasedKobo).toBeGreaterThanOrEqual(0);
      expect(storedDisputes[0]?.heldAtOpeningKobo).toBe(
        6_000_000 - releasedKobo,
      );

      if (approval.status === 200) {
        expect(releasedKobo).toBe(3_000_000);
      } else {
        expect(approval.status).toBe(409);
        const body = (await approval.json()) as { code?: string };
        expect(body.code).toBe("DISPUTE_OPEN");
        expect(releasedKobo).toBe(0);
      }
    },
  );
});
