import { describe, expect, it } from "vitest";

import type {
  MilestoneStatus,
  Order,
  OrderAgreement,
  OrderStatus,
} from "../../types";
import {
  actorWithRole,
  buyerActor,
  makeAgreement,
  makeAuditEntry,
  makeMilestone,
  makeOrder,
  NOW,
  reviewerActor,
  sellerActor,
} from "./fixtures";
import { transition, type TransitionResult } from "../orderStateMachine";

function expectSuccess(result: TransitionResult) {
  if (!result.ok) {
    throw new Error(
      `Expected success but got ${result.error.code}: ${result.error.message}`,
    );
  }

  return result;
}

function expectFailure(result: TransitionResult) {
  if (result.ok) {
    throw new Error("Expected failure but the transition succeeded.");
  }

  return result.error;
}

function orderInState(
  status: OrderStatus,
  milestoneStatuses: MilestoneStatus[] = ["pending"],
  agreementOverrides: Partial<OrderAgreement> = {},
): Order {
  const milestones = milestoneStatuses.map((milestoneStatus, index) =>
    makeMilestone({
      id: `ms_${index + 1}`,
      position: index + 1,
      title: `Milestone ${index + 1}`,
      amountKobo: 50_000,
      status: milestoneStatus,
      submittedAt:
        milestoneStatus === "submitted" ||
        milestoneStatus === "approved" ||
        milestoneStatus === "disputed"
          ? "2026-10-05T00:00:00.000Z"
          : null,
      approvedAt:
        milestoneStatus === "approved" ? "2026-10-06T00:00:00.000Z" : null,
    }),
  );

  return makeOrder({
    status,
    totalAmountKobo: milestones.reduce(
      (total, milestone) => total + milestone.amountKobo,
      0,
    ),
    agreement: makeAgreement({ milestones, ...agreementOverrides }),
  });
}

describe("legal order transitions", () => {
  it("sends an agreement from draft", () => {
    const order = orderInState("draft");
    const result = expectSuccess(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(result.order.status).toBe("awaiting_acceptance");
    expect(result.order.updatedAt).toBe(NOW);
    expect(result.auditEntry.action).toBe("agreement.sent");
  });

  it("accepts an agreement from awaiting acceptance", () => {
    const order = orderInState("awaiting_acceptance");
    const result = expectSuccess(
      transition(order, { type: "accept_agreement" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("awaiting_funding");
    expect(result.order.agreement?.acceptedByBuyerAt).toBe(NOW);
    expect(result.auditEntry.action).toBe("agreement.accepted");
  });

  it("declines an agreement from awaiting acceptance", () => {
    const order = orderInState("awaiting_acceptance");
    const result = expectSuccess(
      transition(order, { type: "decline_agreement" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("cancelled");
    expect(result.auditEntry.action).toBe("agreement.declined");
    expect(result.auditEntry.event).toBe("decline_agreement");
    expect(result.order.agreement?.acceptedByBuyerAt).toBeNull();
  });

  it("funds an accepted order", () => {
    const order = orderInState("awaiting_funding", ["pending"], {
      acceptedByBuyerAt: "2026-10-03T00:00:00.000Z",
    });
    const result = expectSuccess(
      transition(order, { type: "fund_order" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("in_progress");
    expect(result.auditEntry.action).toBe("payment.funded");
  });

  it("starts a pending milestone", () => {
    const order = orderInState("in_progress");
    const result = expectSuccess(
      transition(
        order,
        { type: "start_milestone", milestoneId: "ms_1" },
        sellerActor,
        NOW,
      ),
    );

    expect(result.order.status).toBe("in_progress");
    expect(result.order.agreement?.milestones[0]?.status).toBe("in_progress");
    expect(result.auditEntry.action).toBe("milestone.started");
  });

  it.each(["pending", "in_progress"] as const)(
    "submits a %s milestone",
    (milestoneStatus) => {
      const order = orderInState("in_progress", [milestoneStatus]);
      const result = expectSuccess(
        transition(
          order,
          { type: "submit_milestone", milestoneId: "ms_1" },
          sellerActor,
          NOW,
        ),
      );

      expect(result.order.agreement?.milestones[0]?.status).toBe("submitted");
      expect(result.order.agreement?.milestones[0]?.submittedAt).toBe(NOW);
      expect(result.auditEntry.action).toBe("milestone.submitted");
    },
  );

  it("approves a submitted milestone", () => {
    const order = orderInState("in_progress", ["submitted"]);
    const result = expectSuccess(
      transition(
        order,
        { type: "approve_milestone", milestoneId: "ms_1" },
        buyerActor,
        NOW,
      ),
    );

    expect(result.order.agreement?.milestones[0]?.status).toBe("approved");
    expect(result.order.agreement?.milestones[0]?.approvedAt).toBe(NOW);
    expect(result.auditEntry.action).toBe("milestone.approved");
  });

  it("requests changes for a submitted milestone and returns it to in progress", () => {
    const order = orderInState("in_progress", ["submitted"]);
    const result = expectSuccess(
      transition(
        order,
        {
          type: "request_milestone_changes",
          milestoneId: "ms_1",
          reason: "The hem is unfinished.",
        },
        buyerActor,
        NOW,
      ),
    );

    expect(result.order.status).toBe("in_progress");
    expect(result.order.agreement?.milestones[0]?.status).toBe("in_progress");
    expect(result.order.agreement?.milestones[0]?.submittedAt).toBeNull();
    expect(result.order.agreement?.milestones[0]?.approvedAt).toBeNull();
    expect(result.auditEntry).toMatchObject({
      action: "milestone.changes_requested",
      event: "request_milestone_changes",
      milestoneId: "ms_1",
      fromStatus: "in_progress",
      toStatus: "in_progress",
      reason: "The hem is unfinished.",
    });
    expect(result.auditEntry.description).toContain("The hem is unfinished.");
  });

  it("marks a fully approved order as delivered", () => {
    const order = orderInState("in_progress", ["approved", "approved"]);
    const result = expectSuccess(
      transition(order, { type: "mark_delivered" }, sellerActor, NOW),
    );

    expect(result.order.status).toBe("awaiting_delivery");
    expect(result.auditEntry.action).toBe("delivery.marked");
  });

  it("confirms delivery", () => {
    const order = orderInState("awaiting_delivery", ["approved"]);
    const result = expectSuccess(
      transition(order, { type: "confirm_delivery" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("completed");
    expect(result.auditEntry.action).toBe("delivery.confirmed");
  });

  it("opens a milestone dispute", () => {
    const order = orderInState("in_progress", ["submitted"]);
    const result = expectSuccess(
      transition(
        order,
        {
          type: "open_dispute",
          milestoneId: "ms_1",
          reasonCategory: "work_not_delivered",
          description: "The seller never delivered the work.",
        },
        buyerActor,
        NOW,
      ),
    );

    expect(result.order.status).toBe("disputed");
    expect(result.order.agreement?.milestones[0]?.status).toBe("submitted");
    expect(result.auditEntry.action).toBe("dispute.opened");
    expect(result.auditEntry.milestoneId).toBe("ms_1");
  });

  it("opens a whole-order dispute from awaiting delivery", () => {
    const order = makeOrder({
      status: "awaiting_delivery",
      totalAmountKobo: 100_000,
      agreement: makeAgreement({
        milestones: [
          makeMilestone({
            id: "ms_1",
            position: 1,
            title: "Fabric sourcing",
            amountKobo: 60_000,
            status: "approved",
            submittedAt: "2026-10-05T00:00:00.000Z",
            approvedAt: "2026-10-06T00:00:00.000Z",
          }),
        ],
      }),
    });
    const result = expectSuccess(
      transition(
        order,
        {
          type: "open_dispute",
          reasonCategory: "buyer_unresponsive",
          description: "The buyer never responded to the delivery.",
        },
        buyerActor,
        NOW,
      ),
    );

    expect(result.order.status).toBe("disputed");
    expect(result.order.agreement?.milestones[0]?.status).toBe("approved");
    expect(result.auditEntry.milestoneId).toBeNull();
  });

  it("resolves a milestone dispute to the seller and completes the order", () => {
    const order = orderInState("disputed", ["approved", "disputed"]);
    const result = expectSuccess(
      transition(
        order,
        { type: "resolve_dispute_release", milestoneId: "ms_2" },
        reviewerActor,
        NOW,
      ),
    );

    expect(result.order.status).toBe("completed");
    expect(result.order.agreement?.milestones[1]?.status).toBe("closed_by_dispute");
    expect(result.order.agreement?.milestones[0]?.status).toBe("approved");
    expect(result.auditEntry.action).toBe("dispute.resolved");
  });

  it("resumes work after a release when milestones remain", () => {
    const order = orderInState("disputed", ["disputed", "pending"]);
    const result = expectSuccess(
      transition(
        order,
        { type: "resolve_dispute_release", milestoneId: "ms_1" },
        reviewerActor,
        NOW,
      ),
    );

    expect(result.order.status).toBe("completed");
    expect(result.order.agreement?.milestones[0]?.status).toBe("closed_by_dispute");
    expect(result.order.agreement?.milestones[1]?.status).toBe("closed_by_dispute");
  });

  it("resolves a whole-order dispute to the seller", () => {
    const order = orderInState("disputed", ["approved"]);
    const result = expectSuccess(
      transition(order, { type: "resolve_dispute_release" }, reviewerActor, NOW),
    );

    expect(result.order.status).toBe("completed");
  });

  it("refunds the buyer after a milestone dispute", () => {
    const order = orderInState("disputed", ["disputed"]);
    const result = expectSuccess(
      transition(
        order,
        { type: "resolve_dispute_refund", milestoneId: "ms_1" },
        reviewerActor,
        NOW,
      ),
    );

    expect(result.order.status).toBe("cancelled");
    expect(result.order.agreement?.milestones[0]?.status).toBe("closed_by_dispute");
    expect(result.auditEntry.action).toBe("dispute.resolved");
  });

  it("refunds the buyer after a whole-order dispute", () => {
    const order = orderInState("disputed", ["approved"]);
    const result = expectSuccess(
      transition(order, { type: "resolve_dispute_refund" }, reviewerActor, NOW),
    );

    expect(result.order.status).toBe("cancelled");
  });

  it.each(["draft", "awaiting_acceptance", "awaiting_funding"] as const)(
    "cancels an order in %s before funding",
    (status) => {
      const order = orderInState(status);
      const result = expectSuccess(
        transition(order, { type: "cancel_order" }, buyerActor, NOW),
      );

      expect(result.order.status).toBe("cancelled");
      expect(result.auditEntry.action).toBe("order.cancelled");
    },
  );

  it("lets the seller cancel before funding", () => {
    const order = orderInState("awaiting_acceptance");
    const result = expectSuccess(
      transition(order, { type: "cancel_order" }, sellerActor, NOW),
    );

    expect(result.order.status).toBe("cancelled");
  });
});

describe("illegal transitions", () => {
  it("rejects funding a cancelled order", () => {
    const error = expectFailure(
      transition(orderInState("cancelled"), { type: "fund_order" }, buyerActor, NOW),
    );

    expect(error.code).toBe("INVALID_TRANSITION");
  });

  it("rejects confirming delivery before the order is delivered", () => {
    const order = orderInState("in_progress", ["approved"]);
    const error = expectFailure(
      transition(order, { type: "confirm_delivery" }, buyerActor, NOW),
    );

    expect(error.code).toBe("INVALID_TRANSITION");
  });

  it("rejects declining an agreement after it was accepted", () => {
    const error = expectFailure(
      transition(
        orderInState("awaiting_funding", ["pending"], {
          acceptedByBuyerAt: "2026-10-03T00:00:00.000Z",
        }),
        { type: "decline_agreement" },
        buyerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("INVALID_TRANSITION");
  });

  it("rejects opening a dispute before funding", () => {
    const error = expectFailure(
      transition(
        orderInState("awaiting_funding"),
        { type: "open_dispute" },
        buyerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("INVALID_TRANSITION");
  });

  it("rejects starting a milestone outside in-progress", () => {
    const error = expectFailure(
      transition(
        orderInState("awaiting_funding"),
        { type: "start_milestone", milestoneId: "ms_1" },
        sellerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("INVALID_TRANSITION");
  });
});

describe("role and ownership checks", () => {
  it("rejects a buyer trying to submit a milestone", () => {
    const order = orderInState("in_progress", ["pending"]);
    const error = expectFailure(
      transition(
        order,
        { type: "submit_milestone", milestoneId: "ms_1" },
        buyerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a seller requesting milestone changes", () => {
    const error = expectFailure(
      transition(
        orderInState("in_progress", ["submitted"]),
        {
          type: "request_milestone_changes",
          milestoneId: "ms_1",
          reason: "Seller request.",
        },
        sellerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects an unrelated buyer requesting milestone changes", () => {
    const error = expectFailure(
      transition(
        orderInState("in_progress", ["submitted"]),
        {
          type: "request_milestone_changes",
          milestoneId: "ms_1",
          reason: "Unrelated buyer request.",
        },
        actorWithRole("usr_other_buyer", "buyer"),
        NOW,
      ),
    );

    expect(error.code).toBe("ACTOR_NOT_PARTY");
  });

  it("rejects a reviewer requesting milestone changes", () => {
    const error = expectFailure(
      transition(
        orderInState("in_progress", ["submitted"]),
        {
          type: "request_milestone_changes",
          milestoneId: "ms_1",
          reason: "Reviewer request.",
        },
        reviewerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a seller accepting the agreement", () => {
    const error = expectFailure(
      transition(
        orderInState("awaiting_acceptance"),
        { type: "accept_agreement" },
        sellerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a seller declining the agreement", () => {
    const error = expectFailure(
      transition(
        orderInState("awaiting_acceptance"),
        { type: "decline_agreement" },
        sellerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a buyer resolving a dispute", () => {
    const error = expectFailure(
      transition(
        orderInState("disputed", ["approved"]),
        { type: "resolve_dispute_release" },
        buyerActor,
        NOW,
      ),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a reviewer cancelling an order", () => {
    const error = expectFailure(
      transition(orderInState("draft"), { type: "cancel_order" }, reviewerActor, NOW),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a different buyer acting on the order", () => {
    const error = expectFailure(
      transition(
        orderInState("awaiting_acceptance"),
        { type: "accept_agreement" },
        actorWithRole("usr_other_buyer", "buyer"),
        NOW,
      ),
    );

    expect(error.code).toBe("ACTOR_NOT_PARTY");
  });

  it("rejects a different seller acting on the order", () => {
    const error = expectFailure(
      transition(
        orderInState("draft"),
        { type: "send_agreement" },
        actorWithRole("usr_other_seller", "seller"),
        NOW,
      ),
    );

    expect(error.code).toBe("ACTOR_NOT_PARTY");
  });
});

describe("guards", () => {
  it("rejects a missing agreement", () => {
    const order = makeOrder({ status: "draft", agreement: null });
    const error = expectFailure(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "AGREEMENT_MISSING",
    });
  });

  it("rejects an agreement with no milestones", () => {
    const order = makeOrder({
      status: "draft",
      agreement: makeAgreement({ milestones: [] }),
    });
    const error = expectFailure(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "NO_MILESTONES",
    });
  });

  it("rejects a non-positive milestone amount", () => {
    const order = makeOrder({
      status: "draft",
      agreement: makeAgreement({
        milestones: [makeMilestone({ amountKobo: 0 })],
      }),
    });
    const error = expectFailure(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "INVALID_MILESTONE_AMOUNT",
    });
  });

  it("rejects milestones that do not add up to the order total", () => {
    const order = makeOrder({
      status: "draft",
      totalAmountKobo: 100_000,
      agreement: makeAgreement({
        milestones: [makeMilestone({ amountKobo: 50_000 })],
      }),
    });
    const error = expectFailure(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONE_TOTAL_MISMATCH",
    });
  });

  it("rejects sending an agreement with non-pending milestones", () => {
    const order = makeOrder({
      status: "draft",
      agreement: makeAgreement({
        milestones: [makeMilestone({ status: "approved" })],
      }),
    });
    const error = expectFailure(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONES_NOT_PENDING",
    });
  });

  it("rejects accepting an already accepted agreement", () => {
    const order = makeOrder({
      status: "awaiting_acceptance",
      agreement: makeAgreement({
        acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
      }),
    });
    const error = expectFailure(
      transition(order, { type: "accept_agreement" }, buyerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "AGREEMENT_ALREADY_ACCEPTED",
    });
  });

  it("rejects funding an unaccepted agreement", () => {
    const order = makeOrder({
      status: "awaiting_funding",
      agreement: makeAgreement({ acceptedByBuyerAt: null }),
    });
    const error = expectFailure(
      transition(order, { type: "fund_order" }, buyerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "AGREEMENT_NOT_ACCEPTED",
    });
  });

  it("rejects a milestone event without a milestoneId", () => {
    const error = expectFailure(
      transition(
        orderInState("in_progress"),
        { type: "start_milestone" },
        sellerActor,
        NOW,
      ),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONE_REQUIRED",
    });
  });

  it("rejects a milestone event for a missing milestone", () => {
    const error = expectFailure(
      transition(
        orderInState("in_progress"),
        { type: "start_milestone", milestoneId: "ms_missing" },
        sellerActor,
        NOW,
      ),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONE_NOT_FOUND",
    });
  });

  it("rejects milestone actions when the milestone is in the wrong status", () => {
    const startError = expectFailure(
      transition(
        orderInState("in_progress", ["approved"]),
        { type: "start_milestone", milestoneId: "ms_1" },
        sellerActor,
        NOW,
      ),
    );
    expect(startError).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONE_WRONG_STATUS",
    });

    const approveError = expectFailure(
      transition(
        orderInState("in_progress", ["pending"]),
        { type: "approve_milestone", milestoneId: "ms_1" },
        buyerActor,
        NOW,
      ),
    );
    expect(approveError).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONE_WRONG_STATUS",
    });

    const changesError = expectFailure(
      transition(
        orderInState("in_progress", ["pending"]),
        {
          type: "request_milestone_changes",
          milestoneId: "ms_1",
          reason: "Not submitted yet.",
        },
        buyerActor,
        NOW,
      ),
    );
    expect(changesError).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONE_WRONG_STATUS",
    });

    const disputeError = expectFailure(
      transition(
        orderInState("in_progress", ["approved"]),
        {
          type: "open_dispute",
          milestoneId: "ms_1",
          reasonCategory: "",
          description: "A reason category is required before anything else.",
        },
        buyerActor,
        NOW,
      ),
    );
    expect(disputeError).toMatchObject({
      code: "GUARD_FAILED",
      guard: "DISPUTE_REASON_REQUIRED",
    });

  });

  it("requires a written reason for a change request", () => {
    const order = orderInState("in_progress", ["submitted"]);
    const missing = expectFailure(
      transition(
        order,
        { type: "request_milestone_changes", milestoneId: "ms_1" },
        buyerActor,
        NOW,
      ),
    );

    expect(missing).toMatchObject({
      code: "GUARD_FAILED",
      guard: "CHANGES_REASON_REQUIRED",
    });

    const tooLong = expectFailure(
      transition(
        order,
        {
          type: "request_milestone_changes",
          milestoneId: "ms_1",
          reason: "x".repeat(2001),
        },
        buyerActor,
        NOW,
      ),
    );

    expect(tooLong).toMatchObject({
      code: "GUARD_FAILED",
      guard: "CHANGES_REASON_TOO_LONG",
    });
  });

  it("limits a milestone to three change requests counted from the audit log", () => {
    const baseOrder = orderInState("in_progress", ["submitted"]);
    const requestEntry = (index: number) =>
      makeAuditEntry({
        id: `aud_request_${index}`,
        actorId: buyerActor.id,
        actorRole: "buyer",
        action: "milestone.changes_requested",
        event: "request_milestone_changes",
        description: `Change request ${index}`,
        milestoneId: "ms_1",
        fromStatus: "in_progress",
        toStatus: "in_progress",
        createdAt: `2026-11-0${index}T00:00:00.000Z`,
      });

    const allowed = transition(
      { ...baseOrder, auditLog: [requestEntry(1), requestEntry(2)] },
      {
        type: "request_milestone_changes",
        milestoneId: "ms_1",
        reason: "Third request.",
      },
      buyerActor,
      NOW,
    );

    expectSuccess(allowed);

    const rejected = expectFailure(
      transition(
        { ...baseOrder, auditLog: [requestEntry(1), requestEntry(2), requestEntry(3)] },
        {
          type: "request_milestone_changes",
          milestoneId: "ms_1",
          reason: "Fourth request.",
        },
        buyerActor,
        NOW,
      ),
    );

    expect(rejected).toMatchObject({
      code: "GUARD_FAILED",
      guard: "CHANGES_LIMIT_REACHED",
    });
    expect(rejected.message).toContain("Approve it, or open a dispute in Block 7.");
  });

  it("rejects delivery while milestones are not all approved", () => {
    const markError = expectFailure(
      transition(
        orderInState("in_progress", ["approved", "pending"]),
        { type: "mark_delivered" },
        sellerActor,
        NOW,
      ),
    );
    expect(markError).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONES_NOT_APPROVED",
    });

    const confirmError = expectFailure(
      transition(
        orderInState("awaiting_delivery", ["approved", "submitted"]),
        { type: "confirm_delivery" },
        buyerActor,
        NOW,
      ),
    );
    expect(confirmError).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONES_NOT_APPROVED",
    });

  });
});

describe("immutability", () => {
  it("does not mutate the original order on success", () => {
    const order = orderInState("in_progress", ["submitted"]);
    const snapshot = structuredClone(order);
    const result = expectSuccess(
      transition(
        order,
        { type: "approve_milestone", milestoneId: "ms_1" },
        buyerActor,
        NOW,
      ),
    );

    expect(order).toEqual(snapshot);
    expect(result.order).not.toBe(order);
    expect(result.order.agreement).not.toBe(order.agreement);
    expect(result.order.agreement?.milestones[0]).not.toBe(
      order.agreement?.milestones[0],
    );
    expect(order.auditLog).toBeUndefined();
    expect(result.order.auditLog).toHaveLength(1);
  });

  it("does not mutate the original order on failure", () => {
    const order = orderInState("cancelled");
    const snapshot = structuredClone(order);
    const result = transition(order, { type: "fund_order" }, buyerActor, NOW);

    expect(result.ok).toBe(false);
    expect(order).toEqual(snapshot);
  });

  it("keeps existing audit entries and appends to a copied log", () => {
    const existing = makeAuditEntry();
    const order = makeOrder({
      status: "awaiting_acceptance",
      agreement: makeAgreement(),
      auditLog: [existing],
    });
    const result = expectSuccess(
      transition(order, { type: "accept_agreement" }, buyerActor, NOW),
    );

    expect(result.order.auditLog).toHaveLength(2);
    expect(result.order.auditLog?.[0]).toBe(existing);
    expect(result.order.auditLog?.[1]).toBe(result.auditEntry);
    expect(order.auditLog).toEqual([existing]);
  });
});

describe("audit entries", () => {
  it("records the actor, role, event, states and time", () => {
    const order = orderInState("awaiting_acceptance");
    const result = expectSuccess(
      transition(order, { type: "accept_agreement" }, buyerActor, NOW),
    );

    expect(result.auditEntry).toMatchObject({
      orderId: order.id,
      actorId: buyerActor.id,
      actorRole: "buyer",
      action: "agreement.accepted",
      event: "accept_agreement",
      milestoneId: null,
      fromStatus: "awaiting_acceptance",
      toStatus: "awaiting_funding",
      createdAt: NOW,
    });
    expect(result.auditEntry.description).toContain(order.reference);
    expect(result.order.auditLog).toEqual([result.auditEntry]);
  });

  it("records the milestone id for milestone events", () => {
    const order = orderInState("in_progress", ["submitted"]);
    const result = expectSuccess(
      transition(
        order,
        { type: "approve_milestone", milestoneId: "ms_1" },
        buyerActor,
        NOW,
      ),
    );

    expect(result.auditEntry).toMatchObject({
      action: "milestone.approved",
      event: "approve_milestone",
      milestoneId: "ms_1",
      fromStatus: "in_progress",
      toStatus: "in_progress",
    });
  });

  it("does not create an audit entry when a transition fails", () => {
    const order = orderInState("cancelled");
    const result = transition(order, { type: "fund_order" }, buyerActor, NOW);

    expect(result.ok).toBe(false);
    expect(order.auditLog).toBeUndefined();
  });
});
