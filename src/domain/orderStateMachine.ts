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

type AgreementCheck =
  | { agreement: OrderAgreement }
  | { error: TransitionError };

type MilestoneCheck =
  | { agreement: OrderAgreement; milestone: Milestone }
  | { error: TransitionError };

const DISPUTE_REASON_CATEGORIES = [
  "work_not_delivered",
  "work_not_as_agreed",
  "buyer_unresponsive",
  "payment_problem",
  "other",
] as const;

const allowedRoles: Record<OrderEventType, readonly UserRole[]> = {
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

const allowedFromStates: Record<OrderEventType, readonly OrderStatus[]> = {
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

function transitionError(
  code: TransitionErrorCode,
  message: string,
): TransitionError {
  return { code, message };
}

function guardError(guard: GuardCode, message: string): TransitionError {
  return { code: "GUARD_FAILED", guard, message };
}

function fail(error: TransitionError): TransitionResult {
  return { ok: false, error };
}

function isOrderParty(order: Order, actor: TransitionActor): boolean {
  if (actor.role === "buyer") {
    return actor.id === order.buyerId;
  }

  if (actor.role === "seller") {
    return actor.id === order.sellerId;
  }

  return true;
}

function requireCompleteAgreement(order: Order): AgreementCheck {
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

function requireMilestone(order: Order, event: OrderEvent): MilestoneCheck {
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

function requireAllMilestonesApproved(order: Order): AgreementCheck {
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

function withMilestoneUpdate(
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

function succeed(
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

export function transition(
  order: Order,
  event: OrderEvent,
  actor: TransitionActor,
  now: string,
): TransitionResult {
  if (!allowedFromStates[event.type].includes(order.status)) {
    return fail(
      transitionError(
        "INVALID_TRANSITION",
        `Cannot "${event.type}" an order in "${order.status}".`,
      ),
    );
  }

  if (!allowedRoles[event.type].includes(actor.role)) {
    return fail(
      transitionError(
        "NOT_ALLOWED_FOR_ROLE",
        `Role "${actor.role}" cannot perform "${event.type}".`,
      ),
    );
  }

  if (!isOrderParty(order, actor)) {
    return fail(
      transitionError(
        "ACTOR_NOT_PARTY",
        `Actor "${actor.id}" is not the ${actor.role} on order ${order.reference}.`,
      ),
    );
  }

  switch (event.type) {
    case "send_agreement": {
      const check = requireCompleteAgreement(order);
      if ("error" in check) {
        return fail(check.error);
      }

      if (
        check.agreement.milestones.some(
          (milestone) => milestone.status !== "pending",
        )
      ) {
        return fail(
          guardError(
            "MILESTONES_NOT_PENDING",
            "Every milestone must be pending before the agreement is sent.",
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "awaiting_acceptance",
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "agreement.sent",
        `Agreement sent for ${order.reference}.`,
      );
    }

    case "accept_agreement": {
      const check = requireCompleteAgreement(order);
      if ("error" in check) {
        return fail(check.error);
      }

      if (check.agreement.acceptedByBuyerAt !== null) {
        return fail(
          guardError(
            "AGREEMENT_ALREADY_ACCEPTED",
            "The buyer has already accepted this agreement.",
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "awaiting_funding",
        updatedAt: now,
        agreement: {
          ...check.agreement,
          acceptedByBuyerAt: now,
        },
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "agreement.accepted",
        `Buyer accepted the agreement for ${order.reference}.`,
      );
    }

    case "decline_agreement": {
      const updatedOrder: Order = {
        ...order,
        status: "cancelled",
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "agreement.declined",
        `Buyer declined the agreement for ${order.reference}.`,
      );
    }

    case "fund_order": {
      const check = requireCompleteAgreement(order);
      if ("error" in check) {
        return fail(check.error);
      }

      if (check.agreement.acceptedByBuyerAt === null) {
        return fail(
          guardError(
            "AGREEMENT_NOT_ACCEPTED",
            "The buyer must accept the agreement before funding.",
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "in_progress",
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "payment.funded",
        `Simulated funding completed for ${order.reference}.`,
      );
    }

    case "start_milestone": {
      const check = requireMilestone(order, event);
      if ("error" in check) {
        return fail(check.error);
      }

      if (check.milestone.status !== "pending") {
        return fail(
          guardError(
            "MILESTONE_WRONG_STATUS",
            `Milestone "${check.milestone.title}" must be pending to start.`,
          ),
        );
      }

      const updatedOrder = withMilestoneUpdate(
        order,
        check.agreement,
        check.milestone,
        { status: "in_progress" },
        now,
      );

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "milestone.started",
        `Seller started milestone "${check.milestone.title}".`,
        check.milestone.id,
      );
    }

    case "submit_milestone": {
      const check = requireMilestone(order, event);
      if ("error" in check) {
        return fail(check.error);
      }

      if (
        check.milestone.status !== "pending" &&
        check.milestone.status !== "in_progress"
      ) {
        return fail(
          guardError(
            "MILESTONE_WRONG_STATUS",
            `Milestone "${check.milestone.title}" must be pending or in progress to submit.`,
          ),
        );
      }

      const updatedOrder = withMilestoneUpdate(
        order,
        check.agreement,
        check.milestone,
        { status: "submitted", submittedAt: now },
        now,
      );

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "milestone.submitted",
        `Seller submitted milestone "${check.milestone.title}".`,
        check.milestone.id,
      );
    }

    case "request_milestone_changes": {
      const check = requireMilestone(order, event);
      if ("error" in check) {
        return fail(check.error);
      }

      if (order.status === "disputed") {
        return fail(
          guardError(
            "DISPUTE_OPEN",
            `Cannot request changes on milestone "${check.milestone.title}" while order ${order.reference} is disputed. A reviewer must decide the dispute first.`,
          ),
        );
      }

      if (check.milestone.status !== "submitted") {
        return fail(
          guardError(
            "MILESTONE_WRONG_STATUS",
            `Milestone "${check.milestone.title}" must be submitted to request changes.`,
          ),
        );
      }

      const reason = event.reason?.trim() ?? "";

      if (reason.length === 0) {
        return fail(
          guardError(
            "CHANGES_REASON_REQUIRED",
            `A written reason is required to request changes to milestone "${check.milestone.title}".`,
          ),
        );
      }

      if (reason.length > 2000) {
        return fail(
          guardError(
            "CHANGES_REASON_TOO_LONG",
            `The reason for milestone "${check.milestone.title}" must be 2000 characters or fewer; this one is ${reason.length}.`,
          ),
        );
      }

      const changesUsed = (order.auditLog ?? []).filter(
        (entry) =>
          entry.event === "request_milestone_changes" &&
          entry.milestoneId === check.milestone.id,
      ).length;

      if (changesUsed >= 3) {
        return fail(
          guardError(
            "CHANGES_LIMIT_REACHED",
            `"${check.milestone.title}" has already used all 3 change requests. Approve it, or open a dispute in Block 7.`,
          ),
        );
      }

      const updatedOrder = withMilestoneUpdate(
        order,
        check.agreement,
        check.milestone,
        { status: "in_progress", submittedAt: null, approvedAt: null },
        now,
      );

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "milestone.changes_requested",
        `Buyer requested changes to milestone "${check.milestone.title}": ${reason}`,
        check.milestone.id,
        reason,
      );
    }

    case "approve_milestone": {
      const check = requireMilestone(order, event);
      if ("error" in check) {
        return fail(check.error);
      }

      if (order.status === "disputed") {
        return fail(
          guardError(
            "DISPUTE_OPEN",
            `Cannot approve milestone "${check.milestone.title}" while order ${order.reference} is disputed. A reviewer must decide the dispute first.`,
          ),
        );
      }

      if (check.milestone.status !== "submitted") {
        return fail(
          guardError(
            "MILESTONE_WRONG_STATUS",
            `Milestone "${check.milestone.title}" must be submitted to approve.`,
          ),
        );
      }

      const updatedOrder = withMilestoneUpdate(
        order,
        check.agreement,
        check.milestone,
        { status: "approved", approvedAt: now },
        now,
      );

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "milestone.approved",
        `Buyer approved milestone "${check.milestone.title}".`,
        check.milestone.id,
      );
    }

    case "mark_delivered": {
      const check = requireAllMilestonesApproved(order);
      if ("error" in check) {
        return fail(check.error);
      }

      if (order.status === "disputed") {
        return fail(
          guardError(
            "DISPUTE_OPEN",
            `Cannot mark order ${order.reference} as delivered while it is disputed. A reviewer must decide the dispute first.`,
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "awaiting_delivery",
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "delivery.marked",
        `Seller marked order ${order.reference} as delivered.`,
      );
    }

    case "confirm_delivery": {
      const check = requireAllMilestonesApproved(order);
      if ("error" in check) {
        return fail(check.error);
      }

      if (order.status === "disputed") {
        return fail(
          guardError(
            "DISPUTE_OPEN",
            `Cannot confirm delivery for order ${order.reference} while it is disputed. A reviewer must decide the dispute first.`,
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "completed",
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "delivery.confirmed",
        `Buyer confirmed delivery for ${order.reference}.`,
      );
    }

    case "open_dispute": {
      const reasonCategory = event.reasonCategory ?? "";
      const description = event.description?.trim() ?? "";

      if (
        !DISPUTE_REASON_CATEGORIES.includes(
          reasonCategory as (typeof DISPUTE_REASON_CATEGORIES)[number],
        )
      ) {
        return fail(
          guardError(
            "DISPUTE_REASON_REQUIRED",
            `Cannot open a dispute on order ${order.reference}: a reason category is required. Choose from work not delivered, work not as agreed, buyer unresponsive, payment problem or other.`,
          ),
        );
      }

      if (description.length === 0) {
        return fail(
          guardError(
            "DISPUTE_DESCRIPTION_REQUIRED",
            `Cannot open a dispute on order ${order.reference}: a written description is required (1 to 2000 characters).`,
          ),
        );
      }

      if (description.length > 2000) {
        return fail(
          guardError(
            "DISPUTE_DESCRIPTION_TOO_LONG",
            `Cannot open a dispute on order ${order.reference}: the description must be 2000 characters or fewer; this one is ${description.length}.`,
          ),
        );
      }

      const approvedKobo = (order.agreement?.milestones ?? [])
        .filter((milestone) => milestone.status === "approved")
        .reduce((total, milestone) => total + milestone.amountKobo, 0);
      const heldKobo = order.totalAmountKobo - approvedKobo;

      if (heldKobo <= 0) {
        return fail(
          guardError(
            "NO_FUNDS_HELD",
            `Cannot open a dispute on order ${order.reference}: no simulated funds are held, so there is nothing to freeze. The order must be funded before a dispute can be opened.`,
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "disputed",
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "dispute.opened",
        `Dispute opened on order ${order.reference} by the ${actor.role}.`,
        event.milestoneId ?? null,
        reasonCategory,
      );
    }

    case "take_dispute_case": {
      const updatedOrder: Order = {
        ...order,
        status: order.status,
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "dispute.taken",
        `Reviewer took the dispute case on order ${order.reference}.`,
        event.milestoneId ?? null,
      );
    }

    case "resolve_dispute_release": {
      const updatedOrder: Order = {
        ...order,
        status: "completed",
        updatedAt: now,
        agreement: order.agreement
          ? {
              ...order.agreement,
              milestones: order.agreement.milestones.map((milestone) =>
                milestone.status === "approved"
                  ? milestone
                  : { ...milestone, status: "closed_by_dispute" },
              ),
            }
          : null,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "dispute.resolved",
        `Reviewer released the dispute for ${order.reference} to the seller.`,
        event.milestoneId ?? null,
        null,
      );
    }

    case "resolve_dispute_refund": {
      const updatedOrder: Order = {
        ...order,
        status: "cancelled",
        updatedAt: now,
        agreement: order.agreement
          ? {
              ...order.agreement,
              milestones: order.agreement.milestones.map((milestone) =>
                milestone.status === "approved"
                  ? milestone
                  : { ...milestone, status: "closed_by_dispute" },
              ),
            }
          : null,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "dispute.resolved",
        `Reviewer refunded the buyer for ${order.reference}.`,
        event.milestoneId ?? null,
        null,
      );
    }

    case "resolve_dispute_split": {
      const approvedKobo = (order.agreement?.milestones ?? [])
        .filter((milestone) => milestone.status === "approved")
        .reduce((total, milestone) => total + milestone.amountKobo, 0);
      const heldKobo = order.totalAmountKobo - approvedKobo;
      const releaseKobo = event.releaseKobo ?? 0;
      const refundKobo = event.refundKobo ?? 0;

      if (releaseKobo + refundKobo !== heldKobo) {
        return fail(
          guardError(
            "DISPUTE_AMOUNT_MISMATCH",
            `Cannot split the dispute for ${order.reference}: the release and refund amounts must add up to the held amount of ${heldKobo}.`,
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "completed",
        updatedAt: now,
        agreement: order.agreement
          ? {
              ...order.agreement,
              milestones: order.agreement.milestones.map((milestone) =>
                milestone.status === "approved"
                  ? milestone
                  : { ...milestone, status: "closed_by_dispute" },
              ),
            }
          : null,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "dispute.resolved",
        `Reviewer split the dispute for ${order.reference}.`,
        event.milestoneId ?? null,
        null,
      );
    }

    case "withdraw_dispute": {
      const openEntries = (order.auditLog ?? [])
        .filter((entry) => entry.event === "open_dispute")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const openEntry = openEntries[0];

      if (!openEntry) {
        return fail(
          transitionError(
            "INVALID_TRANSITION",
            `Cannot "withdraw_dispute" an order with no open dispute.`,
          ),
        );
      }

      if (actor.id !== openEntry.actorId) {
        return fail(
          transitionError(
            "ACTOR_NOT_PARTY",
            `Actor "${actor.id}" is not the buyer or seller on order ${order.reference}.`,
          ),
        );
      }

      const previousStatus = openEntry.fromStatus ?? order.status;
      const updatedOrder: Order = {
        ...order,
        status: previousStatus,
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "dispute.withdrawn",
        `Dispute on order ${order.reference} was withdrawn by the ${actor.role}.`,
        event.milestoneId ?? null,
        null,
      );
    }

    case "cancel_order": {
      if (order.status === "disputed") {
        return fail(
          guardError(
            "DISPUTE_OPEN",
            `Cannot cancel order ${order.reference} while it is disputed. A reviewer must decide the dispute first.`,
          ),
        );
      }

      const updatedOrder: Order = {
        ...order,
        status: "cancelled",
        updatedAt: now,
      };

      return succeed(
        order,
        updatedOrder,
        event,
        actor,
        now,
        "order.cancelled",
        `Order ${order.reference} was cancelled before funding.`,
      );
    }
  }

  return fail(
    transitionError("INVALID_TRANSITION", `Unhandled event "${event.type}".`),
  );
}
