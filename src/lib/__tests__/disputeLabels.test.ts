import { describe, expect, it } from "vitest";
import type { Dispute } from "@/types";
import {
  disputeStatusLabels,
  sortDisputesForReview,
} from "@/lib/disputeLabels";
import { milestoneStatusLabels } from "@/lib/orderLabels";
import { eventAvailabilityLabels } from "@/components/orders/orderDetailHelpers";

function makeDispute(overrides: Partial<Dispute>): Dispute {
  return {
    id: "dis_test",
    orderId: "ord_test",
    milestoneId: null,
    raisedBy: "usr_buyer_chiamaka",
    assignedReviewerId: null,
    reasonCategory: "work_not_delivered",
    description: "Test dispute.",
    status: "open",
    responseDeadlineAt: "2026-11-13T12:00:00.000Z",
    heldAtOpeningKobo: 1_000_000,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-06T12:00:00.000Z",
    updatedAt: "2026-11-06T12:00:00.000Z",
    resolvedAt: null,
    ...overrides,
  };
}

describe("dispute labels", () => {
  it("labels a milestone closed by dispute as Closed by dispute", async () => {
    expect(milestoneStatusLabels.closed_by_dispute).toBe("Closed by dispute");
  });

  it("has a label for every dispute status", async () => {
    expect(disputeStatusLabels).toEqual({
      open: "Open",
      under_review: "Under review",
      resolved_buyer: "Resolved for buyer",
      resolved_seller: "Resolved for seller",
      resolved_split: "Resolved by split",
      withdrawn: "Withdrawn",
    });
  });

  it("no longer shows any Coming in Block 7 action labels", async () => {
    expect(Object.values(eventAvailabilityLabels)).not.toContain(
      "Coming in Block 7",
    );
  });
});

describe("reviewer dispute ordering", () => {
  it("shows open cases first, then resolved, then withdrawn", async () => {
    const resolved = makeDispute({
      id: "dis_resolved",
      status: "resolved_buyer",
      version: 1,
      createdAt: "2026-11-09T12:00:00.000Z",
    });
    const openNewer = makeDispute({
      id: "dis_open_newer",
      status: "under_review",
      version: 1,
      createdAt: "2026-11-08T12:00:00.000Z",
    });
    const openOlder = makeDispute({
      id: "dis_open_older",
      status: "open",
      version: 1,
      createdAt: "2026-11-07T12:00:00.000Z",
    });
    const withdrawn = makeDispute({
      id: "dis_withdrawn",
      status: "withdrawn",
      version: 1,
      createdAt: "2026-11-10T12:00:00.000Z",
    });

    const sorted = sortDisputesForReview([
      resolved,
      withdrawn,
      openOlder,
      openNewer,
    ]);

    expect(sorted.map((dispute) => dispute.id)).toEqual([
      "dis_open_newer",
      "dis_open_older",
      "dis_resolved",
      "dis_withdrawn",
    ]);
  });
});
