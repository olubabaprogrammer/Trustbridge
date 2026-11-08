import type { Order, OrderEvent } from "@/types";

import type {
  TransitionActor,
  TransitionResult,
} from "./orderStateMachineRules";

import {
  DISPUTE_REASON_CATEGORIES,
  allowedFromStates,
  allowedRoles,
  fail,
  guardError,
  isOrderParty,
  requireAllMilestonesApproved,
  requireCompleteAgreement,
  requireMilestone,
  succeed,
  transitionError,
  withMilestoneUpdate,
} from "./orderStateMachineRules";

export type {
  AgreementCheck,
  GuardCode,
  MilestoneCheck,
  TransitionActor,
  TransitionError,
  TransitionErrorCode,
  TransitionResult,
} from "./orderStateMachineRules";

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
