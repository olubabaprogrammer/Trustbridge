import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { makeAuditEntry, makeOrder, NOW } from "../../domain/__tests__/fixtures";
import type {
  Dispute,
  DisputeOutcome,
  Order,
  OrderStatus,
} from "../../types";
import {
  deriveSellerTrustEvents,
  recordDisputeOutcome,
  recordOrderCancelled,
  recordOrderCompleted,
} from "../sellerTrust";
import { closeAllDemoStores, createDemoStore, type DemoStore } from "../store";

let tempDir: string;
let store: DemoStore;

beforeEach(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-rules-"));
  store = createDemoStore(
    path.join(tempDir, "db.json"),
    "2026-11-06T12:00:00.000Z",
  );
});

afterEach(async () => {
  await closeAllDemoStores();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function completedOrder(timing: "on_time" | "late"): Order {
  const base = makeOrder({ id: `ord_${timing}`, status: "completed" });
  const deliveredAt =
    timing === "on_time"
      ? "2026-10-30T09:00:00.000Z"
      : "2026-11-02T09:00:00.000Z";

  return {
    ...base,
    agreement: base.agreement
      ? {
          ...base.agreement,
          deliveryDeadline: "2026-11-01T23:59:59.999Z",
        }
      : null,
    auditLog: [
      makeAuditEntry({
        id: `aud_${timing}_delivered`,
        orderId: base.id,
        actorId: base.sellerId,
        actorRole: "seller",
        action: "delivery.marked",
        event: "mark_delivered",
        description: "Seller marked delivered.",
        createdAt: deliveredAt,
      }),
      makeAuditEntry({
        id: `aud_${timing}_confirmed`,
        orderId: base.id,
        actorId: base.buyerId,
        actorRole: "buyer",
        action: "delivery.confirmed",
        event: "confirm_delivery",
        description: "Buyer confirmed delivery.",
        createdAt: "2026-11-03T09:00:00.000Z",
      }),
    ],
  };
}

function cancelledOrder({
  id,
  buyerCancelled,
  event,
  fromStatus = "awaiting_funding",
}: {
  id: string;
  buyerCancelled: boolean;
  event: "cancel_order" | "decline_agreement";
  fromStatus?: OrderStatus;
}): Order {
  const base = makeOrder({ id, status: "cancelled" });
  const actorId = buyerCancelled ? base.buyerId : base.sellerId;

  return {
    ...base,
    auditLog: [
      makeAuditEntry({
        id: `aud_${id}`,
        orderId: id,
        actorId,
        actorRole: buyerCancelled ? "buyer" : "seller",
        action:
          event === "decline_agreement"
            ? "agreement.declined"
            : "order.cancelled",
        event,
        description: "Order cancelled before funding.",
        fromStatus,
        toStatus: "cancelled",
        createdAt: "2026-11-02T09:00:00.000Z",
      }),
    ],
  };
}

function disputeFor(
  order: Order,
  outcome: DisputeOutcome,
  status: Dispute["status"] = outcome === "buyer_upheld"
    ? "resolved_buyer"
    : outcome === "seller_upheld"
      ? "resolved_seller"
      : outcome === "split"
        ? "resolved_split"
        : "withdrawn",
): Dispute {
  return {
    id: `dis_${outcome}`,
    orderId: order.id,
    milestoneId: null,
    raisedBy: order.buyerId,
    assignedReviewerId: "usr_reviewer",
    reasonCategory: "work_not_delivered",
    description: "Rule table dispute.",
    status,
    responseDeadlineAt: "2026-11-10T09:00:00.000Z",
    heldAtOpeningKobo: 100_000,
    evidence: [],
    decision: {
      outcome,
      amountKobo: 100_000,
      releaseKobo: outcome === "seller_upheld" ? 100_000 : 0,
      refundKobo: outcome === "buyer_upheld" ? 100_000 : 0,
      explanation: "Rule table decision.",
      reviewerId: "usr_reviewer",
      decidedAt: "2026-11-03T09:00:00.000Z",
      idempotencyKey: `dispute:dis_${outcome}:${outcome}`,
    },
    outcome,
    version: 1,
    createdAt: "2026-11-02T09:00:00.000Z",
    updatedAt: "2026-11-02T09:00:00.000Z",
    resolvedAt: "2026-11-03T09:00:00.000Z",
  };
}

async function onlyEventFor(orderId: string) {
  return (await store.getSellerTrustEvents()).filter(
    (event) => event.orderId === orderId,
  );
}

describe("approved seller trust rules", () => {
  it.each([
    ["on_time", "on_time"],
    ["late", "late"],
  ] as const)(
    "records exactly one completed event for a %s completion",
    async (label, timing) => {
      const order = completedOrder(label);
      await store.createOrder(order);

      await recordOrderCompleted(store, order, NOW);
      await recordOrderCompleted(store, order, NOW);

      expect(await onlyEventFor(order.id)).toEqual([
        expect.objectContaining({
          kind: "completed",
          timing,
          sourceKey: `order:${order.id}:completed`,
        }),
      ]);
    },
  );

  it.each(["buyer", "seller"] as const)(
    "records exactly one neutral cancellation for a %s cancellation",
    async (party) => {
      const order = cancelledOrder({
        id: `ord_cancel_${party}`,
        buyerCancelled: party === "buyer",
        event: "cancel_order",
      });

      await store.createOrder(order);
      await recordOrderCancelled(store, order, NOW);
      await recordOrderCancelled(store, order, NOW);

      expect(await onlyEventFor(order.id)).toEqual([
        expect.objectContaining({
          kind: "cancelled",
          cancelledBy: party,
          sourceKey: `order:${order.id}:cancelled`,
        }),
      ]);
    },
  );

  it("treats a buyer decline as a buyer cancellation exactly once", async () => {
    const order = cancelledOrder({
      id: "ord_declined",
      buyerCancelled: true,
      event: "decline_agreement",
      fromStatus: "awaiting_acceptance",
    });

    await store.createOrder(order);
    await recordOrderCancelled(store, order, NOW);
    await recordOrderCancelled(store, order, NOW);

    expect(await onlyEventFor(order.id)).toEqual([
      expect.objectContaining({
        kind: "cancelled",
        cancelledBy: "buyer",
        fromStatus: "awaiting_acceptance",
        sourceKey: "order:ord_declined:cancelled",
      }),
    ]);
  });

  it.each(["seller_upheld", "split", "buyer_upheld"] as const)(
    "records exactly one %s dispute outcome and no completion",
    async (outcome) => {
      const order = makeOrder({
        id: `ord_outcome_${outcome}`,
        status: outcome === "buyer_upheld" ? "cancelled" : "completed",
      });
      await store.createOrder(order);
      const dispute = disputeFor(order, outcome);
      await store.createDispute(dispute);

      await recordDisputeOutcome(store, dispute, NOW);
      await recordDisputeOutcome(store, dispute, NOW);

      expect(await onlyEventFor(order.id)).toEqual([
        expect.objectContaining({
          kind: "dispute",
          outcome,
          sourceKey: `dispute:${dispute.id}:outcome`,
        }),
      ]);
    },
  );

  it("records exactly one withdrawn dispute outcome", async () => {
    const order = makeOrder({ id: "ord_withdrawn", status: "in_progress" });
    await store.createOrder(order);
    const dispute = disputeFor(order, "withdrawn");
    await store.createDispute(dispute);

    await recordDisputeOutcome(store, dispute, NOW);
    await recordDisputeOutcome(store, dispute, NOW);

    expect(await onlyEventFor(order.id)).toEqual([
      expect.objectContaining({
        kind: "dispute",
        outcome: "withdrawn",
        sourceKey: `dispute:${dispute.id}:outcome`,
      }),
    ]);
  });

  it("creates no event for an open dispute", async () => {
    const order = makeOrder({ id: "ord_open_dispute", status: "disputed" });
    const dispute = disputeFor(order, "withdrawn");
    dispute.status = "open";
    dispute.outcome = null;
    dispute.decision = null;
    dispute.resolvedAt = null;

    expect(deriveSellerTrustEvents([order], [dispute], NOW)).toEqual([]);
    expect(deriveSellerTrustEvents([order], [dispute], NOW)).toEqual([]);
  });

  it("creates no event for a milestone change request", async () => {
    const order = makeOrder({
      id: "ord_change_request",
      status: "in_progress",
      auditLog: [
        makeAuditEntry({
          id: "aud_change_request",
          orderId: "ord_change_request",
          actorId: "usr_buyer",
          actorRole: "buyer",
          action: "milestone.changes_requested",
          event: "request_milestone_changes",
          description: "Buyer requested changes.",
          fromStatus: "in_progress",
          toStatus: "in_progress",
        }),
      ],
    });

    expect(deriveSellerTrustEvents([order], [], NOW)).toEqual([]);
    expect(deriveSellerTrustEvents([order], [], NOW)).toEqual([]);
  });
});
