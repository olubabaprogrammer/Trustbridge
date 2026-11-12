import { getDateOnlyInTimeZone } from "@/lib/dateOnly";
import type { RepositoryClient } from "@/server/repository/types";
import type {
  CompletionTiming,
  Dispute,
  Order,
  SellerTrustEvent,
} from "@/types";

const TRUST_TIME_ZONE = "Africa/Lagos";

function firstSellerDeliveryAt(order: Order): string | null {
  const entry = order.auditLog?.find(
    (item) =>
      item.event === "mark_delivered" && item.actorId === order.sellerId,
  );

  return entry?.createdAt ?? null;
}

export function completionTiming(
  order: Order,
): { timing: CompletionTiming; deadlineDate: string; deliveredDate: string } | null {
  const deliveredAt = firstSellerDeliveryAt(order);
  const deadline = order.agreement?.deliveryDeadline;

  if (!deliveredAt || !deadline) {
    return null;
  }

  const deliveredDate = getDateOnlyInTimeZone(deliveredAt, TRUST_TIME_ZONE);
  const deadlineDate = deadline.slice(0, 10);

  return {
    timing: deliveredDate <= deadlineDate ? "on_time" : "late",
    deadlineDate,
    deliveredDate,
  };
}

export function buildCompletionEvent(
  order: Order,
  recordedAt: string,
): SellerTrustEvent | null {
  if (order.status !== "completed") {
    return null;
  }

  const confirmed = order.auditLog?.find(
    (item) => item.event === "confirm_delivery",
  );
  const timing = completionTiming(order);

  if (!confirmed || !timing) {
    return null;
  }

  return {
    id: `trust_order_${order.id}_completed`,
    sourceKey: `order:${order.id}:completed`,
    sellerId: order.sellerId,
    orderId: order.id,
    kind: "completed",
    occurredAt: confirmed.createdAt,
    recordedAt,
    note: "Buyer confirmed delivery.",
    timing: timing.timing,
    deadlineDate: timing.deadlineDate,
    deliveredDate: timing.deliveredDate,
    completedDate: getDateOnlyInTimeZone(confirmed.createdAt, TRUST_TIME_ZONE),
    orderValueKobo: order.totalAmountKobo,
  };
}

export function buildCancellationEvent(
  order: Order,
  recordedAt: string,
): SellerTrustEvent | null {
  if (order.status !== "cancelled") {
    return null;
  }

  const cancelled = order.auditLog?.find(
    (item) =>
      item.event === "cancel_order" || item.event === "decline_agreement",
  );

  if (!cancelled?.fromStatus) {
    return null;
  }

  const cancelledBy =
    cancelled.actorId === order.buyerId ? "buyer" : "seller";

  return {
    id: `trust_order_${order.id}_cancelled`,
    sourceKey: `order:${order.id}:cancelled`,
    sellerId: order.sellerId,
    orderId: order.id,
    kind: "cancelled",
    occurredAt: cancelled.createdAt,
    recordedAt,
    note: `Order cancelled by the ${cancelledBy} before funding.`,
    cancelledBy,
    fromStatus: cancelled.fromStatus,
  };
}

export function buildDisputeEvent(
  dispute: Dispute,
  order: Order,
  recordedAt: string,
): SellerTrustEvent | null {
  if (!dispute.decision) {
    return null;
  }

  return {
    id: `trust_dispute_${dispute.id}_outcome`,
    sourceKey: `dispute:${dispute.id}:outcome`,
    sellerId: order.sellerId,
    orderId: order.id,
    kind: "dispute",
    occurredAt: dispute.decision.decidedAt,
    recordedAt,
    note:
      dispute.decision.outcome === "withdrawn"
        ? "Dispute withdrawn before a decision."
        : `Reviewer resolved the dispute: ${dispute.decision.outcome}.`,
    disputeId: dispute.id,
    outcome: dispute.decision.outcome,
  };
}

export type SellerTrustReconcileIssue = {
  orderId: string;
  code:
    | "MISSING_SELLER_DELIVERY_MARK"
    | "MISSING_DELIVERY_DEADLINE";
};

function findReconcileIssues(orders: Order[]): SellerTrustReconcileIssue[] {
  const issues: SellerTrustReconcileIssue[] = [];

  for (const order of orders) {
    const confirmed = order.auditLog?.some(
      (item) => item.event === "confirm_delivery",
    );

    if (order.status !== "completed" || !confirmed) {
      continue;
    }

    if (!order.agreement?.deliveryDeadline) {
      issues.push({
        orderId: order.id,
        code: "MISSING_DELIVERY_DEADLINE",
      });
    } else if (!firstSellerDeliveryAt(order)) {
      issues.push({
        orderId: order.id,
        code: "MISSING_SELLER_DELIVERY_MARK",
      });
    }
  }

  return issues;
}

export function deriveSellerTrustEvents(
  orders: Order[],
  disputes: Dispute[],
  recordedAt: string,
): SellerTrustEvent[] {
  const ordersById = new Map(orders.map((order) => [order.id, order]));
  const events: SellerTrustEvent[] = [];

  for (const order of orders) {
    const completion = buildCompletionEvent(order, recordedAt);
    const cancellation = buildCancellationEvent(order, recordedAt);

    if (completion) {
      events.push(completion);
    }

    if (cancellation) {
      events.push(cancellation);
    }
  }

  for (const dispute of disputes) {
    const order = ordersById.get(dispute.orderId);

    if (!order) {
      continue;
    }

    const event = buildDisputeEvent(dispute, order, recordedAt);

    if (event) {
      events.push(event);
    }
  }

  return events;
}

export async function reconcileSellerTrustEvents(
  store: RepositoryClient,
  now: string,
): Promise<{
  added: number;
  existing: number;
  issues: SellerTrustReconcileIssue[];
}> {
  const orders = await store.getOrders();
  const expected = deriveSellerTrustEvents(
    orders,
    await store.getDisputes(),
    now,
  );
  let added = 0;
  let existing = 0;

  for (const event of expected) {
    const result = await store.appendSellerTrustEvent(event);

    if (result.appended) {
      added += 1;
    } else {
      existing += 1;
    }
  }

  return { added, existing, issues: findReconcileIssues(orders) };
}

export async function recordOrderCompleted(
  store: RepositoryClient,
  order: Order,
  now: string,
): Promise<SellerTrustEvent | null> {
  const event = buildCompletionEvent(order, now);

  return event ? (await store.appendSellerTrustEvent(event)).event : null;
}

export async function recordOrderCancelled(
  store: RepositoryClient,
  order: Order,
  now: string,
): Promise<SellerTrustEvent | null> {
  const event = buildCancellationEvent(order, now);

  return event ? (await store.appendSellerTrustEvent(event)).event : null;
}

export async function recordDisputeOutcome(
  store: RepositoryClient,
  dispute: Dispute,
  now: string,
): Promise<SellerTrustEvent | null> {
  const order = await store.getOrder(dispute.orderId);

  if (!order) {
    return null;
  }

  const event = buildDisputeEvent(dispute, order, now);

  return event ? (await store.appendSellerTrustEvent(event)).event : null;
}
