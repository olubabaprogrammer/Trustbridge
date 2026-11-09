import { getDateOnlyInTimeZone } from "@/lib/dateOnly";
import type { DemoStore } from "@/server/store";
import type {
  CompletionTiming,
  Dispute,
  Order,
  OrderStatus,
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

export function recordOrderCompleted(
  store: DemoStore,
  order: Order,
  now: string,
): SellerTrustEvent | null {
  const timing = completionTiming(order);

  if (!timing) {
    return null;
  }

  const completedEntry = order.auditLog?.find(
    (item) => item.event === "confirm_delivery",
  );
  const occurredAt = completedEntry?.createdAt ?? now;

  const event: SellerTrustEvent = {
    id: `trust_order_${order.id}_completed`,
    sourceKey: `order:${order.id}:completed`,
    sellerId: order.sellerId,
    orderId: order.id,
    kind: "completed",
    occurredAt,
    recordedAt: now,
    note: "Buyer confirmed delivery.",
    timing: timing.timing,
    deadlineDate: timing.deadlineDate,
    deliveredDate: timing.deliveredDate,
    completedDate: getDateOnlyInTimeZone(occurredAt, TRUST_TIME_ZONE),
    orderValueKobo: order.totalAmountKobo,
  };

  return store.appendSellerTrustEvent(event).event;
}

export function recordOrderCancelled({
  store,
  order,
  actorId,
  fromStatus,
  now,
}: {
  store: DemoStore;
  order: Order;
  actorId: string;
  fromStatus: OrderStatus;
  now: string;
}): SellerTrustEvent {
  const cancelledBy = actorId === order.buyerId ? "buyer" : "seller";
  const auditEntry = order.auditLog?.find(
    (item) => item.event === "cancel_order",
  );
  const event: SellerTrustEvent = {
    id: `trust_order_${order.id}_cancelled`,
    sourceKey: `order:${order.id}:cancelled`,
    sellerId: order.sellerId,
    orderId: order.id,
    kind: "cancelled",
    occurredAt: auditEntry?.createdAt ?? now,
    recordedAt: now,
    note: `Order cancelled by the ${cancelledBy} before funding.`,
    cancelledBy,
    fromStatus,
  };

  return store.appendSellerTrustEvent(event).event;
}

export function recordDisputeOutcome(
  store: DemoStore,
  dispute: Dispute,
  now: string,
): SellerTrustEvent | null {
  if (!dispute.decision) {
    return null;
  }

  const order = store.getOrder(dispute.orderId);

  if (!order) {
    return null;
  }

  const event: SellerTrustEvent = {
    id: `trust_dispute_${dispute.id}_outcome`,
    sourceKey: `dispute:${dispute.id}:outcome`,
    sellerId: order.sellerId,
    orderId: order.id,
    kind: "dispute",
    occurredAt: dispute.decision.decidedAt,
    recordedAt: now,
    note:
      dispute.decision.outcome === "withdrawn"
        ? "Dispute withdrawn before a decision."
        : `Reviewer resolved the dispute: ${dispute.decision.outcome}.`,
    disputeId: dispute.id,
    outcome: dispute.decision.outcome,
  };

  return store.appendSellerTrustEvent(event).event;
}
