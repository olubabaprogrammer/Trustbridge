import type { BadgeVariant } from "@/components/ui/Badge";
import type { ButtonVariant } from "@/components/ui/Button";
import type {
  EvidenceItem,
  Order,
  OrderEventType,
  OrderStatus,
  PaymentLedgerEntryType,
  UserRole,
} from "@/types";

export type LoadState =
  | "loading"
  | "ready"
  | "not_found"
  | "forbidden"
  | "error";

export const roleLabels: Record<UserRole, string> = {
  buyer: "Buyer",
  seller: "Seller",
  reviewer: "Reviewer",
};

export const paymentStatuses: Record<
  OrderStatus,
  { label: string; detail: string; variant: BadgeVariant }
> = {
  draft: {
    label: "Not funded",
    detail: "No simulated funds have moved yet.",
    variant: "neutral",
  },
  awaiting_acceptance: {
    label: "Not funded",
    detail: "The agreement is waiting for the buyer to accept it.",
    variant: "neutral",
  },
  awaiting_funding: {
    label: "Not funded",
    detail: "The agreement is accepted; simulated funding is the next step.",
    variant: "warning",
  },
  in_progress: {
    label: "Simulated funds held",
    detail:
      "The demo shows the funded amount held while milestones are worked on.",
    variant: "warning",
  },
  awaiting_delivery: {
    label: "Simulated funds held",
    detail:
      "All milestones are approved; the buyer confirms delivery next.",
    variant: "warning",
  },
  completed: {
    label: "Simulated release completed",
    detail: "The demo shows milestone funds released to the seller.",
    variant: "success",
  },
  disputed: {
    label: "Simulated funds on hold",
    detail: "A dispute is open, so simulated funds remain held.",
    variant: "danger",
  },
  cancelled: {
    label: "Cancelled",
    detail:
      "No real money moved. Any refund would be simulated in a later block.",
    variant: "neutral",
  },
};

export const enabledActionTypes = new Set<OrderEventType>([
  "send_agreement",
  "accept_agreement",
  "decline_agreement",
  "cancel_order",
  "submit_milestone",
  "approve_milestone",
  "request_milestone_changes",
  "mark_delivered",
  "confirm_delivery",
]);

export const actionSuccessMessages: Partial<Record<OrderEventType, string>> = {
  send_agreement: "Agreement sent to the buyer.",
  accept_agreement:
    "Agreement accepted. The order is now awaiting simulated funding.",
  decline_agreement: "Agreement declined. The order is cancelled.",
  cancel_order: "Order cancelled.",
  submit_milestone: "Milestone submitted with evidence.",
  approve_milestone:
    "Milestone approved. The simulated release for this milestone is complete.",
  request_milestone_changes: "Change request sent to the seller.",
  mark_delivered:
    "Order marked delivered. The buyer can now confirm delivery.",
  confirm_delivery:
    "Delivery confirmed. The order is complete and any remaining held balance was released.",
};

export function actionVariant(type: OrderEventType): ButtonVariant {
  if (
    type === "send_agreement" ||
    type === "accept_agreement" ||
    type === "submit_milestone" ||
    type === "approve_milestone" ||
    type === "mark_delivered" ||
    type === "confirm_delivery"
  ) {
    return "primary";
  }

  if (type === "cancel_order") {
    return "danger";
  }

  return "outline";
}

export const paymentStatusLabels: Record<string, string> = {
  pending: "Pending",
  succeeded: "Succeeded",
  failed: "Failed",
};

export const ledgerTypeLabels: Record<PaymentLedgerEntryType, string> = {
  funded: "Funded",
  released: "Released",
  refunded: "Refunded",
};

export const eventAvailabilityLabels: Partial<
  Record<OrderEventType, string>
> = {
  start_milestone: "Not enabled yet",
  open_dispute: "Coming in Block 7",
  resolve_dispute_release: "Coming in Block 7",
  resolve_dispute_refund: "Coming in Block 7",
};

export function eventAvailabilityLabel(type: OrderEventType): string {
  return eventAvailabilityLabels[type] ?? "Coming later";
}

export function getDeadline(order: Order): string | null {
  if (order.agreement?.deliveryDeadline) {
    return order.agreement.deliveryDeadline;
  }

  const milestones = order.agreement?.milestones ?? [];

  if (milestones.length === 0) {
    return null;
  }

  return milestones.reduce(
    (latest, milestone) =>
      milestone.dueDate > latest ? milestone.dueDate : latest,
    milestones[0].dueDate,
  );
}

export function getMilestoneTitle(
  order: Order,
  milestoneId: string | null,
): string | null {
  if (!milestoneId) {
    return null;
  }

  return (
    order.agreement?.milestones.find(
      (milestone) => milestone.id === milestoneId,
    )?.title ?? null
  );
}

export function getEvidenceForMilestone(
  evidence: EvidenceItem[],
  milestoneId: string,
): EvidenceItem[] {
  return evidence
    .filter((item) => item.milestoneId === milestoneId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export type ChangeRequest = {
  reason: string;
  actorId: string;
  createdAt: string;
};

export function getChangeRequests(
  order: Order,
  milestoneId: string,
): ChangeRequest[] {
  return [...(order.auditLog ?? [])]
    .filter(
      (entry) =>
        entry.event === "request_milestone_changes" &&
        entry.milestoneId === milestoneId,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((entry) => ({
      reason: entry.reason ?? entry.description,
      actorId: entry.actorId,
      createdAt: entry.createdAt,
    }));
}
