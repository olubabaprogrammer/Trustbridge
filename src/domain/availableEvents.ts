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
  "request_milestone_changes",
  "mark_delivered",
  "confirm_delivery",
  "open_dispute",
  "take_dispute_case",
  "resolve_dispute_release",
  "resolve_dispute_refund",
  "resolve_dispute_split",
  "withdraw_dispute",
  "cancel_order",
];

const milestoneOnlyEvents = new Set<OrderEventType>([
  "start_milestone",
  "submit_milestone",
  "approve_milestone",
  "request_milestone_changes",
]);

const disputeEvents = new Set<OrderEventType>([
  "open_dispute",
  "take_dispute_case",
  "resolve_dispute_release",
  "resolve_dispute_refund",
  "resolve_dispute_split",
  "withdraw_dispute",
]);

export function getAvailableEvents(
  order: Order,
  actor: TransitionActor,
): OrderEvent[] {
  const candidates: OrderEvent[] = [];

  for (const type of eventOrder) {
    if (milestoneOnlyEvents.has(type)) {
      const milestones = order.agreement?.milestones ?? [];

      for (const milestone of milestones) {
        candidates.push({
          type,
          milestoneId: milestone.id,
          ...(type === "request_milestone_changes"
            ? { reason: "Reason required from the buyer." }
            : {}),
        });
      }
      continue;
    }

    if (disputeEvents.has(type)) {
      candidates.push({ type });
      continue;
    }

    candidates.push({ type });
  }

  return candidates.filter(
    (event) => transition(order, event, actor, evaluationTime).ok,
  );
}
