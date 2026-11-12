import { describe, expect, it } from "vitest";

import { transition, type TransitionActor } from "../orderStateMachine";
import { makeAgreement, makeMilestone, makeOrder, NOW } from "./fixtures";
import type { Order } from "@/types";

const reviewer: TransitionActor = { id: "usr_reviewer", role: "reviewer" };
const buyer: TransitionActor = { id: "usr_buyer", role: "buyer" };
const seller: TransitionActor = { id: "usr_seller", role: "seller" };

function inProgressOrder(): Order {
  return makeOrder({
    status: "in_progress",
    agreement: makeAgreement({
      milestones: [
        makeMilestone({
          id: "ms_1",
          position: 1,
          title: "Fabric sourcing",
          amountKobo: 60_000,
          status: "approved",
          submittedAt: "2026-11-01T10:00:00.000Z",
          approvedAt: "2026-11-02T10:00:00.000Z",
        }),
        makeMilestone({
          id: "ms_2",
          position: 2,
          title: "Sewing and finishing",
          amountKobo: 40_000,
          status: "pending",
        }),
      ],
    }),
  });
}

function allApprovedOrder(): Order {
  return makeOrder({
    status: "in_progress",
    agreement: makeAgreement({
      milestones: [
        makeMilestone({
          id: "ms_1",
          position: 1,
          title: "Fabric sourcing",
          amountKobo: 60_000,
          status: "approved",
          submittedAt: "2026-11-01T10:00:00.000Z",
          approvedAt: "2026-11-02T10:00:00.000Z",
        }),
        makeMilestone({
          id: "ms_2",
          position: 2,
          title: "Sewing and finishing",
          amountKobo: 40_000,
          status: "approved",
          submittedAt: "2026-11-01T11:00:00.000Z",
          approvedAt: "2026-11-02T11:00:00.000Z",
        }),
      ],
    }),
  });
}

function fullyApprovedDisputedOrder(): Order {
  return makeOrder({
    status: "disputed",
    agreement: makeAgreement({
      milestones: [
        makeMilestone({
          id: "ms_1",
          position: 1,
          title: "Fabric sourcing",
          amountKobo: 60_000,
          status: "approved",
          submittedAt: "2026-11-01T10:00:00.000Z",
          approvedAt: "2026-11-02T10:00:00.000Z",
        }),
        makeMilestone({
          id: "ms_2",
          position: 2,
          title: "Sewing and finishing",
          amountKobo: 40_000,
          status: "approved",
          submittedAt: "2026-11-01T11:00:00.000Z",
          approvedAt: "2026-11-02T11:00:00.000Z",
        }),
      ],
    }),
  });
}

describe("dispute state machine rules", () => {
  it("lets a buyer open a whole order dispute and freezes the order", async () => {
    const result = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "work_not_delivered", description: "The work was not delivered." },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.order.status).toBe("disputed");
      expect(result.order.agreement?.milestones[1]?.status).toBe("pending");
    }
  });

  it("requires a reason category", async () => {
    const result = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "", description: "The work was not delivered." },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("GUARD_FAILED");
      expect(result.error.guard).toBe("DISPUTE_REASON_REQUIRED");
    }
  });

  it("rejects an unknown reason category", async () => {
    const result = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "not_a_real_category", description: "The work was not delivered." },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("GUARD_FAILED");
      expect(result.error.guard).toBe("DISPUTE_REASON_REQUIRED");
    }
  });

  it("requires a written dispute description", async () => {
    const result = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "   " },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.guard).toBe("DISPUTE_DESCRIPTION_REQUIRED");
    }
  });

  it("rejects a dispute description longer than 2000 characters", async () => {
    const result = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "x".repeat(2001) },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.guard).toBe("DISPUTE_DESCRIPTION_TOO_LONG");
    }
  });

  it("refuses to open a dispute when nothing is held", async () => {
    const result = transition(
      allApprovedOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Nothing held here." },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.guard).toBe("NO_FUNDS_HELD");
    }
  });

  it("blocks approving a milestone while the order is disputed", async () => {
    const opened = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Blocked action test." },
      buyer,
      NOW,
    );
    expect(opened.ok).toBe(true);

    if (!opened.ok) {
      throw new Error(opened.error.message);
    }

    const result = transition(
      opened.order,
      { type: "approve_milestone", milestoneId: "ms_2" },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("GUARD_FAILED");
      expect(result.error.guard).toBe("DISPUTE_OPEN");
    }
  });

  it("blocks requesting milestone changes while the order is disputed", async () => {
    const opened = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Blocked action test." },
      buyer,
      NOW,
    );
    expect(opened.ok).toBe(true);

    if (!opened.ok) {
      throw new Error(opened.error.message);
    }

    const result = transition(
      opened.order,
      { type: "request_milestone_changes", milestoneId: "ms_2", reason: "Please redo it." },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.guard).toBe("DISPUTE_OPEN");
    }
  });

  it("blocks marking delivered while the order is disputed", async () => {
    const disputed = transition(
      fullyApprovedDisputedOrder(),
      { type: "mark_delivered" },
      seller,
      NOW,
    );

    expect(disputed.ok).toBe(false);
    if (!disputed.ok) {
      expect(disputed.error.guard).toBe("DISPUTE_OPEN");
    }
  });

  it("blocks confirming delivery while the order is disputed", async () => {
    const disputed = transition(
      fullyApprovedDisputedOrder(),
      { type: "confirm_delivery" },
      buyer,
      NOW,
    );

    expect(disputed.ok).toBe(false);
    if (!disputed.ok) {
      expect(disputed.error.guard).toBe("DISPUTE_OPEN");
    }
  });

  it("blocks cancelling an order while it is disputed", async () => {
    const opened = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Blocked action test." },
      buyer,
      NOW,
    );
    expect(opened.ok).toBe(true);

    if (!opened.ok) {
      throw new Error(opened.error.message);
    }

    const result = transition(opened.order, { type: "cancel_order" }, buyer, NOW);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.guard).toBe("DISPUTE_OPEN");
    }
  });

  it("withdraws a dispute and restores the previous order status", async () => {
    const opened = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Withdraw test." },
      buyer,
      NOW,
    );
    expect(opened.ok).toBe(true);

    if (!opened.ok) {
      throw new Error(opened.error.message);
    }

    const withdrawn = transition(opened.order, { type: "withdraw_dispute" }, buyer, NOW);

    expect(withdrawn.ok).toBe(true);

    if (withdrawn.ok) {
      expect(withdrawn.order.status).toBe("in_progress");
      expect(withdrawn.order.agreement?.milestones[0]?.status).toBe("approved");
      expect(withdrawn.order.agreement?.milestones[1]?.status).toBe("pending");
    }
  });

  it("accepts a one character dispute description", async () => {
    const result = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "x" },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(true);
  });

  it("accepts a dispute description of exactly 2000 characters", async () => {
    const result = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "x".repeat(2000) },
      buyer,
      NOW,
    );

    expect(result.ok).toBe(true);
  });

  it("lets a seller who opened the dispute withdraw it", async () => {
    const opened = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Seller withdraw test." },
      seller,
      NOW,
    );

    if (!opened.ok) {
      throw new Error(opened.error.message);
    }

    const withdrawn = transition(opened.order, { type: "withdraw_dispute" }, seller, NOW);

    expect(withdrawn.ok).toBe(true);
  });

  it("rejects a withdrawal by the party who did not open the dispute", async () => {
    const opened = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Counterpart withdraw test." },
      buyer,
      NOW,
    );

    if (!opened.ok) {
      throw new Error(opened.error.message);
    }

    const result = transition(opened.order, { type: "withdraw_dispute" }, seller, NOW);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("ACTOR_NOT_PARTY");
    }
  });

  it("rejects a withdrawal after the dispute was decided", async () => {
    const decided = transition(
      fullyApprovedDisputedOrder(),
      { type: "resolve_dispute_refund", amountKobo: 100_000 },
      reviewer,
      NOW,
    );

    if (!decided.ok) {
      throw new Error(decided.error.message);
    }

    const result = transition(decided.order, { type: "withdraw_dispute" }, buyer, NOW);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_TRANSITION");
    }
  });

  it("only allows a reviewer to take a dispute case", async () => {
    const buyerAttempt = transition(
      fullyApprovedDisputedOrder(),
      { type: "take_dispute_case" },
      buyer,
      NOW,
    );

    expect(buyerAttempt.ok).toBe(false);
    if (!buyerAttempt.ok) {
      expect(buyerAttempt.error.code).toBe("NOT_ALLOWED_FOR_ROLE");
    }

    const reviewerAttempt = transition(
      fullyApprovedDisputedOrder(),
      { type: "take_dispute_case" },
      reviewer,
      NOW,
    );

    expect(reviewerAttempt.ok).toBe(true);
  });

  it("releases the held money and completes the order", async () => {
    const decided = transition(
      fullyApprovedDisputedOrder(),
      { type: "resolve_dispute_release", amountKobo: 100_000 },
      reviewer,
      NOW,
    );

    expect(decided.ok).toBe(true);

    if (decided.ok) {
      expect(decided.order.status).toBe("completed");
    }
  });

  it("refunds the buyer and cancels the order", async () => {
    const decided = transition(
      fullyApprovedDisputedOrder(),
      { type: "resolve_dispute_refund", amountKobo: 100_000 },
      reviewer,
      NOW,
    );

    expect(decided.ok).toBe(true);

    if (decided.ok) {
      expect(decided.order.status).toBe("cancelled");
    }
  });

  it("accepts a split only when the amounts add up to the held amount", async () => {
    const opened = transition(
      inProgressOrder(),
      { type: "open_dispute", reasonCategory: "other", description: "Split test." },
      buyer,
      NOW,
    );

    if (!opened.ok) {
      throw new Error(opened.error.message);
    }

    const badSplit = transition(opened.order, {
      type: "resolve_dispute_split",
      amountKobo: 40_000,
      releaseKobo: 30_000,
      refundKobo: 30_000,
    }, reviewer, NOW);

    expect(badSplit.ok).toBe(false);
    if (!badSplit.ok) {
      expect(badSplit.error.guard).toBe("DISPUTE_AMOUNT_MISMATCH");
    }

    const goodSplit = transition(opened.order, {
      type: "resolve_dispute_split",
      amountKobo: 40_000,
      releaseKobo: 20_000,
      refundKobo: 20_000,
    }, reviewer, NOW);

    expect(goodSplit.ok).toBe(true);

    if (goodSplit.ok) {
      expect(goodSplit.order.status).toBe("completed");
    }
  });
});
