import { describe, expect, it } from "vitest";

import {
  actorWithRole,
  buyerActor,
  makeAgreement,
  makeMilestone,
  makeOrder,
  NOW,
  reviewerActor,
  sellerActor,
} from "./fixtures";
import { transition } from "../orderStateMachine";
import { expectFailure, expectSuccess, orderInState } from "./orderStateMachine.helpers";

describe("legal order transitions", () => {
  it("sends an agreement from draft", async () => {
    const order = orderInState("draft");
    const result = expectSuccess(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(result.order.status).toBe("awaiting_acceptance");
    expect(result.order.updatedAt).toBe(NOW);
    expect(result.auditEntry.action).toBe("agreement.sent");
  });

  it("accepts an agreement from awaiting acceptance", async () => {
    const order = orderInState("awaiting_acceptance");
    const result = expectSuccess(
      transition(order, { type: "accept_agreement" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("awaiting_funding");
    expect(result.order.agreement?.acceptedByBuyerAt).toBe(NOW);
    expect(result.auditEntry.action).toBe("agreement.accepted");
  });

  it("declines an agreement from awaiting acceptance", async () => {
    const order = orderInState("awaiting_acceptance");
    const result = expectSuccess(
      transition(order, { type: "decline_agreement" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("cancelled");
    expect(result.auditEntry.action).toBe("agreement.declined");
    expect(result.auditEntry.event).toBe("decline_agreement");
    expect(result.order.agreement?.acceptedByBuyerAt).toBeNull();
  });

  it("funds an accepted order", async () => {
    const order = orderInState("awaiting_funding", ["pending"], {
      acceptedByBuyerAt: "2026-10-03T00:00:00.000Z",
    });
    const result = expectSuccess(
      transition(order, { type: "fund_order" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("in_progress");
    expect(result.auditEntry.action).toBe("payment.funded");
  });

  it("starts a pending milestone", async () => {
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

  it("approves a submitted milestone", async () => {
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

  it("requests changes for a submitted milestone and returns it to in progress", async () => {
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

  it("marks a fully approved order as delivered", async () => {
    const order = orderInState("in_progress", ["approved", "approved"]);
    const result = expectSuccess(
      transition(order, { type: "mark_delivered" }, sellerActor, NOW),
    );

    expect(result.order.status).toBe("awaiting_delivery");
    expect(result.auditEntry.action).toBe("delivery.marked");
  });

  it("confirms delivery", async () => {
    const order = orderInState("awaiting_delivery", ["approved"]);
    const result = expectSuccess(
      transition(order, { type: "confirm_delivery" }, buyerActor, NOW),
    );

    expect(result.order.status).toBe("completed");
    expect(result.auditEntry.action).toBe("delivery.confirmed");
  });

  it("opens a milestone dispute", async () => {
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

  it("opens a whole-order dispute from awaiting delivery", async () => {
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

  it("resolves a milestone dispute to the seller and completes the order", async () => {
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

  it("resumes work after a release when milestones remain", async () => {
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

  it("resolves a whole-order dispute to the seller", async () => {
    const order = orderInState("disputed", ["approved"]);
    const result = expectSuccess(
      transition(order, { type: "resolve_dispute_release" }, reviewerActor, NOW),
    );

    expect(result.order.status).toBe("completed");
  });

  it("refunds the buyer after a milestone dispute", async () => {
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

  it("refunds the buyer after a whole-order dispute", async () => {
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

  it("lets the seller cancel before funding", async () => {
    const order = orderInState("awaiting_acceptance");
    const result = expectSuccess(
      transition(order, { type: "cancel_order" }, sellerActor, NOW),
    );

    expect(result.order.status).toBe("cancelled");
  });
});

describe("illegal transitions", () => {
  it("rejects funding a cancelled order", async () => {
    const error = expectFailure(
      transition(orderInState("cancelled"), { type: "fund_order" }, buyerActor, NOW),
    );

    expect(error.code).toBe("INVALID_TRANSITION");
  });

  it("rejects confirming delivery before the order is delivered", async () => {
    const order = orderInState("in_progress", ["approved"]);
    const error = expectFailure(
      transition(order, { type: "confirm_delivery" }, buyerActor, NOW),
    );

    expect(error.code).toBe("INVALID_TRANSITION");
  });

  it("rejects declining an agreement after it was accepted", async () => {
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

  it("rejects opening a dispute before funding", async () => {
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

  it("rejects starting a milestone outside in-progress", async () => {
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
  it("rejects a buyer trying to submit a milestone", async () => {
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

  it("rejects a seller requesting milestone changes", async () => {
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

  it("rejects an unrelated buyer requesting milestone changes", async () => {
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

  it("rejects a reviewer requesting milestone changes", async () => {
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

  it("rejects a seller accepting the agreement", async () => {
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

  it("rejects a seller declining the agreement", async () => {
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

  it("rejects a buyer resolving a dispute", async () => {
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

  it("rejects a reviewer cancelling an order", async () => {
    const error = expectFailure(
      transition(orderInState("draft"), { type: "cancel_order" }, reviewerActor, NOW),
    );

    expect(error.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects a different buyer acting on the order", async () => {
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

  it("rejects a different seller acting on the order", async () => {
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
