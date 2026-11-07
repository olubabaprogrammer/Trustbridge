import type { Order, OrderEvent, OrderEventType } from "@/types";
import { transition, type TransitionActor } from "./orderStateMachine";

const evaluationTime = "1970-01-01T00:00:00.000Z";

const eventOrder: readonly OrderEventType[] = [
  "send_agreement",
  "accept_agreement",
  "decline_agreement",
  "fund_order",
  "start_milestone",
  "submit_milestone",
  "approve_milestone",
  "mark_delivered",
  "confirm_delivery",
  "open_dispute",
  "resolve_dispute_release",
  "resolve_dispute_refund",
  "cancel_order",
];

const milestoneOnlyEvents = new Set<OrderEventType>([
  "start_milestone",
  "submit_milestone",
  "approve_milestone",
]);

const milestoneOptionalEvents = new Set<OrderEventType>([
  "open_dispute",
  "resolve_dispute_release",
  "resolve_dispute_refund",
]);

export function getAvailableEvents(
  order: Order,
  actor: TransitionActor,
): OrderEvent[] {
  const candidates: OrderEvent[] = [];
  const milestones = order.agreement?.milestones ?? [];

  for (const type of eventOrder) {
    if (milestoneOnlyEvents.has(type)) {
      for (const milestone of milestones) {
        candidates.push({ type, milestoneId: milestone.id });
      }
      continue;
    }

    if (milestoneOptionalEvents.has(type)) {
      candidates.push({ type });

      for (const milestone of milestones) {
        candidates.push({ type, milestoneId: milestone.id });
      }
      continue;
    }

    candidates.push({ type });
  }

  return candidates.filter(
    (event) => transition(order, event, actor, evaluationTime).ok,
  );
}
