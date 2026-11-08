import type { BadgeVariant } from "@/components/ui/Badge";
import type {
  Dispute,
  DisputeOutcome,
  DisputeReasonCategory,
  DisputeStatus,
} from "@/types";

export const disputeReasonLabels: Record<DisputeReasonCategory, string> = {
  work_not_delivered: "Work not delivered",
  work_not_as_agreed: "Work not as agreed",
  buyer_unresponsive: "Buyer unresponsive",
  payment_problem: "Payment problem",
  other: "Other",
};

export const disputeReasonCategories = Object.keys(
  disputeReasonLabels,
) as DisputeReasonCategory[];

export const disputeStatusLabels: Record<DisputeStatus, string> = {
  open: "Open",
  under_review: "Under review",
  resolved_buyer: "Resolved for buyer",
  resolved_seller: "Resolved for seller",
  resolved_split: "Resolved by split",
  withdrawn: "Withdrawn",
};

export const disputeStatusVariants: Record<DisputeStatus, BadgeVariant> = {
  open: "warning",
  under_review: "brand",
  resolved_buyer: "success",
  resolved_seller: "success",
  resolved_split: "success",
  withdrawn: "neutral",
};

export const disputeOutcomeLabels: Record<DisputeOutcome, string> = {
  seller_upheld: "Seller upheld",
  buyer_upheld: "Buyer upheld",
  split: "Split",
  withdrawn: "Withdrawn",
};

export function isDisputeOpen(status: DisputeStatus): boolean {
  return status === "open" || status === "under_review";
}

function disputeRank(dispute: Dispute): number {
  if (isDisputeOpen(dispute.status)) {
    return 0;
  }

  return dispute.status === "withdrawn" ? 2 : 1;
}

export function sortDisputesForReview(disputes: Dispute[]): Dispute[] {
  return [...disputes].sort((a, b) => {
    const rank = disputeRank(a) - disputeRank(b);

    return rank !== 0 ? rank : b.createdAt.localeCompare(a.createdAt);
  });
}
