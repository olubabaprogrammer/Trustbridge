import type {
  AuditAction,
  AuditLogEntry,
  Milestone,
  Order,
  OrderAgreement,
  OrderEvent,
  OrderEventType,
  OrderStatus,
  UserRole,
} from "@/types";

import { appendAuditEntry } from "./auditLog";

export type TransitionActor = {
  id: string;
  role: UserRole;
};

export type TransitionErrorCode =
  | "INVALID_TRANSITION"
  | "NOT_ALLOWED_FOR_ROLE"
  | "ACTOR_NOT_PARTY"
  | "GUARD_FAILED";

export type GuardCode =
  | "AGREEMENT_MISSING"
  | "NO_MILESTONES"
  | "INVALID_MILESTONE_AMOUNT"
  | "MILESTONE_TOTAL_MISMATCH"
  | "MILESTONES_NOT_PENDING"
  | "AGREEMENT_ALREADY_ACCEPTED"
  | "AGREEMENT_NOT_ACCEPTED"
  | "MILESTONE_REQUIRED"
  | "MILESTONE_NOT_FOUND"
  | "MILESTONE_WRONG_STATUS"
  | "MILESTONES_NOT_APPROVED"
  | "CHANGES_REASON_REQUIRED"
  | "CHANGES_REASON_TOO_LONG"
  | "CHANGES_LIMIT_REACHED"
  | "NO_FUNDS_HELD"
  | "DISPUTE_OPEN"
  | "DISPUTE_REASON_REQUIRED"
  | "DISPUTE_DESCRIPTION_REQUIRED"
  | "DISPUTE_DESCRIPTION_TOO_LONG"
  | "DISPUTE_AMOUNT_MISMATCH";

export type TransitionError = {
  code: TransitionErrorCode;
  message: string;
  guard?: GuardCode;
};

export type TransitionResult =
  | { ok: true; order: Order; auditEntry: AuditLogEntry }
  | { ok: false; error: TransitionError };

export type AgreementCheck =
  | { agreement: OrderAgreement }
  | { error: TransitionError };

export type MilestoneCheck =
  | { agreement: OrderAgreement; milestone: Milestone }
  | { error: TransitionError };

export const DISPUTE_REASON_CATEGORIES = [
  "work_not_delivered",
  "work_not_as_agreed",
  "buyer_unresponsive",
  "payment_problem",
  "other",
] as const;

export const allowedRoles: Record<OrderEventType, readonly UserRole[]> = {
  send_agreement: ["seller"],
  accept_agreement: ["buyer"],
  decline_agreement: ["buyer"],
  fund_order: ["buyer"],
  start_milestone: ["seller"],
  submit_milestone: ["seller"],
  request_milestone_changes: ["buyer"],
  approve_milestone: ["buyer"],
  mark_delivered: ["seller"],
  confirm_delivery: ["buyer"],
  open_dispute: ["buyer", "seller"],
  take_dispute_case: ["reviewer"],
  resolve_dispute_release: ["reviewer"],
  resolve_dispute_refund: ["reviewer"],
  resolve_dispute_split: ["reviewer"],
  withdraw_dispute: ["buyer", "seller"],
  cancel_order: ["buyer", "seller"],
};

export const allowedFromStates: Record<OrderEventType, readonly OrderStatus[]> = {
  send_agreement: ["draft"],
  accept_agreement: ["awaiting_acceptance"],
  decline_agreement: ["awaiting_acceptance"],
  fund_order: ["awaiting_funding"],
  start_milestone: ["in_progress"],
  submit_milestone: ["in_progress"],
  request_milestone_changes: ["in_progress", "disputed"],
  approve_milestone: ["in_progress", "disputed"],
  mark_delivered: ["in_progress", "disputed"],
  confirm_delivery: ["awaiting_delivery", "disputed"],
  open_dispute: ["in_progress", "awaiting_delivery"],
  take_dispute_case: ["disputed"],
  resolve_dispute_release: ["disputed"],
  resolve_dispute_refund: ["disputed"],
  resolve_dispute_split: ["disputed"],
  withdraw_dispute: ["disputed"],
  cancel_order: ["draft", "awaiting_acceptance", "awaiting_funding", "disputed"],
};

export function transitionError(
  code: TransitionErrorCode,
  message: string,
): TransitionError {
  return { code, message };
}

export function guardError(guard: GuardCode, message: string): TransitionError {
  return { code: "GUARD_FAILED", guard, message };
}

export function fail(error: TransitionError): TransitionResult {
  return { ok: false, error };
}

export function isOrderParty(order: Order, actor: TransitionActor): boolean {
  if (actor.role === "buyer") {
    return actor.id === order.buyerId;
  }

  if (actor.role === "seller") {
    return actor.id === order.sellerId;
  }

  return true;
}

export function requireCompleteAgreement(order: Order): AgreementCheck {
  const agreement = order.agreement;

  if (!agreement) {
    return {
      error: guardError(
        "AGREEMENT_MISSING",
        `Order ${order.reference} has no agreement.`,
      ),
    };
  }

  if (agreement.milestones.length === 0) {
    return {
      error: guardError(
        "NO_MILESTONES",
        `Order ${order.reference} has no milestones.`,
      ),
    };
  }

  if (agreement.milestones.some((milestone) => milestone.amountKobo <= 0)) {
    return {
      error: guardError(
        "INVALID_MILESTONE_AMOUNT",
        "Every milestone amount must be greater than zero.",
      ),
    };
  }

  const milestoneTotal = agreement.milestones.reduce(
    (total, milestone) => total + milestone.amountKobo,
    0,
  );

  if (milestoneTotal !== order.totalAmountKobo) {
    return {
      error: guardError(
        "MILESTONE_TOTAL_MISMATCH",
        `Milestone total ${milestoneTotal} does not match order total ${order.totalAmountKobo}.`,
      ),
    };
  }

  return { agreement };
}

export function requireMilestone(order: Order, event: OrderEvent): MilestoneCheck {
  if (!event.milestoneId) {
    return {
      error: guardError(
        "MILESTONE_REQUIRED",
        `Event "${event.type}" requires a milestoneId.`,
      ),
    };
  }

  const agreement = order.agreement;

  if (!agreement) {
    return {
      error: guardError(
        "AGREEMENT_MISSING",
        `Order ${order.reference} has no agreement.`,
      ),
    };
  }

  const milestone = agreement.milestones.find(
    (item) => item.id === event.milestoneId,
  );

  if (!milestone) {
    return {
      error: guardError(
        "MILESTONE_NOT_FOUND",
        `Milestone "${event.milestoneId}" is not on order ${order.reference}.`,
      ),
    };
  }

  return { agreement, milestone };
}

export function requireAllMilestonesApproved(order: Order): AgreementCheck {
  const agreement = order.agreement;

  if (!agreement) {
    return {
      error: guardError(
        "AGREEMENT_MISSING",
        `Order ${order.reference} has no agreement.`,
      ),
    };
  }

  if (agreement.milestones.length === 0) {
    return {
      error: guardError(
        "NO_MILESTONES",
        `Order ${order.reference} has no milestones.`,
      ),
    };
  }

  if (
    !agreement.milestones.every((milestone) => milestone.status === "approved")
  ) {
    return {
      error: guardError(
        "MILESTONES_NOT_APPROVED",
        "Every milestone must be approved before this step.",
      ),
    };
  }

  return { agreement };
}

export function withMilestoneUpdate(
  order: Order,
  agreement: OrderAgreement,
  milestone: Milestone,
  changes: Partial<Milestone>,
  now: string,
  status: OrderStatus = order.status,
): Order {
  return {
    ...order,
    status,
    updatedAt: now,
    agreement: {
      ...agreement,
      milestones: agreement.milestones.map((item) =>
        item.id === milestone.id ? { ...item, ...changes } : item,
      ),
    },
  };
}

export function succeed(
  originalOrder: Order,
  updatedOrder: Order,
  event: OrderEvent,
  actor: TransitionActor,
  now: string,
  action: AuditAction,
  description: string,
  milestoneId: string | null = event.milestoneId ?? null,
  reason: string | null = null,
): TransitionResult {
  const auditEntry: AuditLogEntry = {
    id: `aud_${originalOrder.id}_${originalOrder.status}_${event.type}_${milestoneId ?? "order"}_${now}`,
    orderId: originalOrder.id,
    actorId: actor.id,
    actorRole: actor.role,
    action,
    event: event.type,
    description,
    milestoneId,
    fromStatus: originalOrder.status,
    toStatus: updatedOrder.status,
    ...(reason ? { reason } : {}),
    createdAt: now,
  };

  return { ok: true, order: appendAuditEntry(updatedOrder, auditEntry), auditEntry };
}
