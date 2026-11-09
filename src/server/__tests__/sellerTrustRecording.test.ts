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
import { createDemoStore, type DemoStore } from "../store";

let tempDir: string;
let store: DemoStore;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-trust-"));
  store = createDemoStore(
    path.join(tempDir, "db.json"),
    "2026-11-06T12:00:00.000Z",
  );
});

afterEach(() => {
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
  it("uses the first seller mark-delivered entry for on-time timing", () => {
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

  it("marks a delivery after the deadline date as late", () => {
    const order = orderWithDeliveryMarks(
      [{ id: "aud_late", createdAt: "2026-11-02T09:00:00.000Z" }],
      "2026-11-01T23:59:59.999Z",
    );

    expect(completionTiming(order)?.timing).toBe("late");
  });

  it("records one completion event for repeated confirmations", () => {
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

    recordOrderCompleted(store, withConfirmation, NOW);
    recordOrderCompleted(store, withConfirmation, NOW);

    expect(
      store
        .getSellerTrustEvents()
        .filter((event) => event.sourceKey === "order:ord_trust_test:completed"),
    ).toEqual([
      expect.objectContaining({
        kind: "completed",
        occurredAt: "2026-10-31T09:00:00.000Z",
        timing: "on_time",
      }),
    ]);
  });

  it("records which party cancelled and from which status", () => {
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

    recordOrderCancelled(store, order, NOW);

    expect(
      store
        .getSellerTrustEvents()
        .find((event) => event.sourceKey === "order:ord_cancelled:cancelled"),
    ).toMatchObject({
      kind: "cancelled",
      cancelledBy: "buyer",
      fromStatus: "awaiting_funding",
      occurredAt: "2026-11-02T09:00:00.000Z",
    });
  });

  it("backfills missing events from completed orders once", () => {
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

    store.createOrder(completed);

    expect(reconcileSellerTrustEvents(store, NOW).added).toBe(1);
    expect(reconcileSellerTrustEvents(store, NOW).added).toBe(0);
    expect(
      store
        .getSellerTrustEvents()
        .filter((event) => event.sourceKey === "order:ord_backfill:completed"),
    ).toHaveLength(1);
  });

  it("does not backfill completion for reviewer-released disputes", () => {
    store.createOrder(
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

    reconcileSellerTrustEvents(store, NOW);

    expect(
      store
        .getSellerTrustEvents()
        .filter(
          (event) => event.orderId === "ord_reviewer_completed",
        ),
    ).toHaveLength(0);
  });

  it("records a withdrawn dispute outcome privately without a completed order", () => {
    const order = makeOrder({ id: "ord_dispute", status: "awaiting_delivery" });
    store.createOrder(order);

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
      createdAt: "2026-11-02T09:00:00.000Z",
      resolvedAt: "2026-11-03T09:00:00.000Z",
    };

    recordDisputeOutcome(store, dispute, NOW);

    expect(
      store
        .getSellerTrustEvents()
        .find(
          (event) => event.sourceKey === "dispute:dis_withdrawn:outcome",
        ),
    ).toMatchObject({
      kind: "dispute",
      outcome: "withdrawn",
      occurredAt: "2026-11-03T09:00:00.000Z",
    });
  });
});
