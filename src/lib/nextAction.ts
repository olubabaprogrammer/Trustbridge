import { getAvailableEvents } from "@/domain/availableEvents";
import type { Inquiry, Order, OrderEventType, User } from "@/types";

/** Events that move an order forward, in the order they come up. */
const prompts: ReadonlyArray<[OrderEventType, string]> = [
  ["send_agreement", "Send the agreement to the buyer"],
  ["accept_agreement", "Review the agreement"],
  ["fund_order", "Fund the order (simulated)"],
  ["approve_milestone", "Review the submitted milestone"],
  ["submit_milestone", "Submit the next milestone"],
  ["mark_delivered", "Mark the order delivered"],
  ["confirm_delivery", "Confirm delivery"],
];

/** What this user can do next on an order, or null when they are waiting. */
export function nextOrderAction(order: Order, user: User): string | null {
  if (user.role === "reviewer") {
    return order.status === "disputed" ? "Review the dispute" : null;
  }

  const available = new Set(
    getAvailableEvents(order, user).map((event) => event.type),
  );

  return prompts.find(([type]) => available.has(type))?.[1] ?? null;
}

/** True when the other person wrote last in an open conversation. */
export function needsReply(inquiry: Inquiry, user: User): boolean {
  const last = inquiry.messages?.at(-1);

  return (
    user.role !== "reviewer" &&
    inquiry.status === "open" &&
    last !== undefined &&
    last.senderId !== user.id
  );
}
