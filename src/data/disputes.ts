import type { Dispute } from "@/types";

export const disputes: Dispute[] = [
  {
    id: "dis_1005",
    orderId: "ord_1005",
    milestoneId: "ms_1005_2",
    raisedBy: "usr_buyer_chiamaka",
    assignedReviewerId: null,
    reasonCategory: "work_not_delivered",
    description:
      "The final fitting and finishing milestone was submitted but the gown was not ready for the wedding date.",
    status: "open",
    responseDeadlineAt: "2026-11-10T09:20:00.000Z",
    heldAtOpeningKobo: 9_000_000,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-03T09:20:00.000Z",
    updatedAt: "2026-11-03T09:20:00.000Z",
    resolvedAt: null,
  },
  {
    id: "dis_1006",
    orderId: "ord_1006",
    milestoneId: null,
    raisedBy: "usr_buyer_david",
    assignedReviewerId: "usr_reviewer_kemi",
    reasonCategory: "work_not_delivered",
    description:
      "The sewing and finishing pieces were not delivered before the offsite, so the buyer requested a refund for the unapproved milestone.",
    status: "resolved_buyer",
    responseDeadlineAt: "2026-11-12T14:30:00.000Z",
    heldAtOpeningKobo: 4_500_000,
    evidence: [],
    decision: {
      outcome: "buyer_upheld",
      amountKobo: 4_500_000,
      releaseKobo: 0,
      refundKobo: 4_500_000,
      explanation:
        "The seller missed the delivery window, so the held amount is refunded to the buyer.",
      reviewerId: "usr_reviewer_kemi",
      decidedAt: "2026-11-05T14:30:00.000Z",
      idempotencyKey: "refund:dis_1006",
    },
    outcome: "buyer_upheld",
    version: 1,
    createdAt: "2026-11-05T14:30:00.000Z",
    updatedAt: "2026-11-05T14:30:00.000Z",
    resolvedAt: "2026-11-05T14:30:00.000Z",
  },
];
