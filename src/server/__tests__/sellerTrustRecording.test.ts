import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { makeAuditEntry, makeOrder, NOW } from "../../domain/__tests__/fixtures";
import type { Dispute, Order } from "../../types";
import {
  completionTiming,
  reconcileSellerTrustEvents,
  recordDisputeOutcome,
  recordOrderCancelled,
  recordOrderCompleted,
} from "../sellerTrust";
import { closeAllDemoStores, createDemoStore, type DemoStore } from "../store";

let tempDir: string;
let store: DemoStore;

beforeEach(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-trust-"));
  store = createDemoStore(
    path.join(tempDir, "db.json"),
    "2026-11-06T12:00:00.000Z",
  );
});

afterEach(async () => {
  await closeAllDemoStores();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function orderWithDeliveryMarks(
  marks: Array<{ id: string; createdAt: string }>,
  deadline = "2026-11-01T23:59:59.999Z",
): Order {
  const base = makeOrder({ id: "ord_trust_test", status: "completed" });

  return {
    ...base,
    agreement: base.agreement
      ? { ...base.agreement, deliveryDeadline: deadline }
      : null,
    auditLog: marks.map((mark, index) =>
      makeAuditEntry({
        id: mark.id,
        orderId: base.id,
        actorId: base.sellerId,
        actorRole: "seller",
        action: "delivery.marked",
        event: "mark_delivered",
        description: `Delivery mark ${index + 1}.`,
        createdAt: mark.createdAt,
      }),
    ),
  };
}

describe("seller trust recording", () => {
  it("uses the first seller mark-delivered entry for on-time timing", async () => {
    const order = orderWithDeliveryMarks([
      { id: "aud_first", createdAt: "2026-10-30T22:00:00.000Z" },
      { id: "aud_second", createdAt: "2026-11-05T22:00:00.000Z" },
    ]);

    expect(completionTiming(order)).toEqual({
      timing: "on_time",
      deadlineDate: "2026-11-01",
      deliveredDate: "2026-10-30",
    });
  });

  it("marks a delivery after the deadline date as late", async () => {
    const order = orderWithDeliveryMarks(
      [{ id: "aud_late", createdAt: "2026-11-02T09:00:00.000Z" }],
      "2026-11-01T23:59:59.999Z",
    );

    expect(completionTiming(order)?.timing).toBe("late");
  });

  it.each([
    ["2026-11-01T22:30:00.000Z", "on_time"],
    ["2026-11-01T23:30:00.000Z", "late"],
  ] as const)(
    "uses the Lagos date for the on-time boundary at %s",
    (deliveredAt, timing) => {
      const order = orderWithDeliveryMarks(
        [{ id: "aud_boundary", createdAt: deliveredAt }],
        "2026-11-01T23:59:59.999Z",
      );

      expect(completionTiming(order)?.timing).toBe(timing);
    },
  );

  it("records one completion event for repeated confirmations", async () => {
    const order = orderWithDeliveryMarks([
      { id: "aud_delivered", createdAt: "2026-10-30T09:00:00.000Z" },
    ]);
    const withConfirmation: Order = {
      ...order,
      auditLog: [
        ...(order.auditLog ?? []),
        makeAuditEntry({
          id: "aud_confirmed",
          orderId: order.id,
          actorId: order.buyerId,
          actorRole: "buyer",
          action: "delivery.confirmed",
          event: "confirm_delivery",
          description: "Buyer confirmed delivery.",
          createdAt: "2026-10-31T09:00:00.000Z",
        }),
      ],
    };

    await store.createOrder(withConfirmation);
    await recordOrderCompleted(store, withConfirmation, NOW);
    await recordOrderCompleted(store, withConfirmation, NOW);

    expect(
      (await store.getSellerTrustEvents()).filter((event) => event.sourceKey === "order:ord_trust_test:completed"),
    ).toEqual([
      expect.objectContaining({
        kind: "completed",
        occurredAt: "2026-10-31T09:00:00.000Z",
        timing: "on_time",
      }),
    ]);
  });

  it("records which party cancelled and from which status", async () => {
    const order = makeOrder({
      id: "ord_cancelled",
      status: "cancelled",
      auditLog: [
        makeAuditEntry({
          id: "aud_cancelled",
          orderId: "ord_cancelled",
          actorId: "usr_buyer",
          actorRole: "buyer",
          action: "order.cancelled",
          event: "cancel_order",
          description: "Buyer cancelled before funding.",
          fromStatus: "awaiting_funding",
          toStatus: "cancelled",
          createdAt: "2026-11-02T09:00:00.000Z",
        }),
      ],
    });

    await store.createOrder(order);
    await recordOrderCancelled(store, order, NOW);

    expect(
      (await store.getSellerTrustEvents()).find((event) => event.sourceKey === "order:ord_cancelled:cancelled"),
    ).toMatchObject({
      kind: "cancelled",
      cancelledBy: "buyer",
      fromStatus: "awaiting_funding",
      occurredAt: "2026-11-02T09:00:00.000Z",
    });
  });

  it("backfills missing events from completed orders once", async () => {
    const order = orderWithDeliveryMarks([
      { id: "aud_backfill_delivered", createdAt: "2026-10-30T09:00:00.000Z" },
    ]);
    const completed: Order = {
      ...order,
      id: "ord_backfill",
      auditLog: [
        ...(order.auditLog ?? []),
        makeAuditEntry({
          id: "aud_backfill_confirmed",
          orderId: "ord_backfill",
          actorId: order.buyerId,
          actorRole: "buyer",
          action: "delivery.confirmed",
          event: "confirm_delivery",
          description: "Buyer confirmed delivery.",
          createdAt: "2026-10-31T09:00:00.000Z",
        }),
      ],
    };

    await store.createOrder(completed);

    expect((await reconcileSellerTrustEvents(store, NOW)).added).toBe(1);
    expect((await reconcileSellerTrustEvents(store, NOW)).added).toBe(0);
    expect(
      (await store.getSellerTrustEvents()).filter((event) => event.sourceKey === "order:ord_backfill:completed"),
    ).toHaveLength(1);
  });

  it("does not backfill completion for reviewer-released disputes", async () => {
    await store.createOrder(
      makeOrder({
        id: "ord_reviewer_completed",
        status: "completed",
        auditLog: [
          makeAuditEntry({
            id: "aud_reviewer_resolved",
            orderId: "ord_reviewer_completed",
            actorId: "usr_reviewer",
            actorRole: "reviewer",
            action: "dispute.resolved",
            event: "resolve_dispute_release",
            description: "Reviewer released the funds.",
            createdAt: "2026-11-02T09:00:00.000Z",
          }),
        ],
      }),
    );

    await reconcileSellerTrustEvents(store, NOW);

    expect(
      (await store.getSellerTrustEvents()).filter(
          (event) => event.orderId === "ord_reviewer_completed",
        ),
    ).toHaveLength(0);
  });

  it("backfills a missing cancellation event", async () => {
    await store.createOrder(
      makeOrder({
        id: "ord_backfill_cancel",
        status: "cancelled",
        auditLog: [
          makeAuditEntry({
            id: "aud_backfill_cancel",
            orderId: "ord_backfill_cancel",
            actorId: "usr_buyer",
            actorRole: "buyer",
            action: "order.cancelled",
            event: "cancel_order",
            description: "Buyer cancelled before funding.",
            fromStatus: "awaiting_funding",
            toStatus: "cancelled",
            createdAt: "2026-11-02T09:00:00.000Z",
          }),
        ],
      }),
    );

    expect((await reconcileSellerTrustEvents(store, NOW)).added).toBe(1);
    expect(
      (await store.getSellerTrustEvents()).filter(
          (event) =>
            event.sourceKey === "order:ord_backfill_cancel:cancelled",
        ),
    ).toHaveLength(1);
  });

  it("backfills a missing dispute outcome event", async () => {
    const order = makeOrder({ id: "ord_backfill_dispute", status: "completed" });
    await store.createOrder(order);
    await store.createDispute({
      id: "dis_backfill",
      orderId: order.id,
      milestoneId: null,
      raisedBy: order.buyerId,
      assignedReviewerId: "usr_reviewer",
      reasonCategory: "work_not_as_agreed",
      description: "Backfill dispute.",
      status: "resolved_seller",
      responseDeadlineAt: "2026-11-10T09:00:00.000Z",
      heldAtOpeningKobo: 100_000,
      evidence: [],
      decision: {
        outcome: "seller_upheld",
        amountKobo: 100_000,
        releaseKobo: 100_000,
        refundKobo: 0,
        explanation: "Seller upheld.",
        reviewerId: "usr_reviewer",
        decidedAt: "2026-11-03T09:00:00.000Z",
        idempotencyKey: "dispute:dis_backfill:seller_upheld",
      },
      outcome: "seller_upheld",
      version: 1,
      createdAt: "2026-11-02T09:00:00.000Z",
      updatedAt: "2026-11-02T09:00:00.000Z",
      resolvedAt: "2026-11-03T09:00:00.000Z",
    });

    expect((await reconcileSellerTrustEvents(store, NOW)).added).toBe(1);
    expect(
      (await store.getSellerTrustEvents()).filter(
          (event) => event.sourceKey === "dispute:dis_backfill:outcome",
        ),
    ).toHaveLength(1);
  });

  it("reports a missing seller delivery mark without guessing an event", async () => {
    await store.createOrder(
      makeOrder({
        id: "ord_missing_mark",
        status: "completed",
        auditLog: [
          makeAuditEntry({
            id: "aud_missing_mark_confirmed",
            orderId: "ord_missing_mark",
            actorId: "usr_buyer",
            actorRole: "buyer",
            action: "delivery.confirmed",
            event: "confirm_delivery",
            description: "Buyer confirmed delivery.",
            createdAt: "2026-10-31T09:00:00.000Z",
          }),
        ],
      }),
    );

    const result = await reconcileSellerTrustEvents(store, NOW);

    expect(result.issues).toEqual([
      {
        orderId: "ord_missing_mark",
        code: "MISSING_SELLER_DELIVERY_MARK",
      },
    ]);
    expect(
      (await store.getSellerTrustEvents()).filter((event) => event.orderId === "ord_missing_mark"),
    ).toHaveLength(0);
  });

  it("records a withdrawn dispute outcome privately without a completed order", async () => {
    const order = makeOrder({ id: "ord_dispute", status: "awaiting_delivery" });
    await store.createOrder(order);

    const dispute: Dispute = {
      id: "dis_withdrawn",
      orderId: order.id,
      milestoneId: null,
      raisedBy: order.buyerId,
      assignedReviewerId: null,
      reasonCategory: "work_not_as_agreed",
      description: "Withdrawn test dispute.",
      status: "withdrawn",
      responseDeadlineAt: "2026-11-10T09:00:00.000Z",
      heldAtOpeningKobo: 100_000,
      evidence: [],
      decision: {
        outcome: "withdrawn",
        amountKobo: 0,
        releaseKobo: 0,
        refundKobo: 0,
        explanation: "Withdrawn before a decision.",
        reviewerId: order.buyerId,
        decidedAt: "2026-11-03T09:00:00.000Z",
        idempotencyKey: "dispute:dis_withdrawn:withdrawn",
      },
      outcome: "withdrawn",
      version: 1,
      createdAt: "2026-11-02T09:00:00.000Z",
      updatedAt: "2026-11-02T09:00:00.000Z",
      resolvedAt: "2026-11-03T09:00:00.000Z",
    };

    await store.createDispute(dispute);
    await recordDisputeOutcome(store, dispute, NOW);

    expect(
      (await store.getSellerTrustEvents()).find(
          (event) => event.sourceKey === "dispute:dis_withdrawn:outcome",
        ),
    ).toMatchObject({
      kind: "dispute",
      outcome: "withdrawn",
      occurredAt: "2026-11-03T09:00:00.000Z",
    });
  });
});
