import { describe, expect, it } from "vitest";

import {
  buyerActor,
  makeAgreement,
  makeAuditEntry,
  makeMilestone,
  makeOrder,
  NOW,
  sellerActor,
} from "./fixtures";
import { transition } from "../orderStateMachine";
import { expectFailure, expectSuccess, orderInState } from "./orderStateMachine.helpers";

describe("guards", () => {
  it("rejects a missing agreement", async () => {
    const order = makeOrder({ status: "draft", agreement: null });
    const error = expectFailure(
      transition(order, { type: "send_agreement" }, sellerActor, NOW),
    );

    expect(error).toMatchObject({
      code: "GUARD_FAILED",
      guard: "AGREEMENT_MISSING",
    });
  });

  it("rejects an agreement with no milestones", async () => {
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

  it("rejects a non-positive milestone amount", async () => {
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

  it("rejects milestones that do not add up to the order total", async () => {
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

  it("rejects sending an agreement with non-pending milestones", async () => {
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

  it("rejects accepting an already accepted agreement", async () => {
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

  it("rejects funding an unaccepted agreement", async () => {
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

  it("rejects a milestone event without a milestoneId", async () => {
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

  it("rejects a milestone event for a missing milestone", async () => {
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

  it("rejects milestone actions when the milestone is in the wrong status", async () => {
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

  it("requires a written reason for a change request", async () => {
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

  it("limits a milestone to three change requests counted from the audit log", async () => {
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

  it("rejects delivery while milestones are not all approved", async () => {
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
  it("does not mutate the original order on success", async () => {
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

  it("does not mutate the original order on failure", async () => {
    const order = orderInState("cancelled");
    const snapshot = structuredClone(order);
    const result = transition(order, { type: "fund_order" }, buyerActor, NOW);

    expect(result.ok).toBe(false);
    expect(order).toEqual(snapshot);
  });

  it("keeps existing audit entries and appends to a copied log", async () => {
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
  it("records the actor, role, event, states and time", async () => {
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

  it("records the milestone id for milestone events", async () => {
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

  it("does not create an audit entry when a transition fails", async () => {
    const order = orderInState("cancelled");
    const result = transition(order, { type: "fund_order" }, buyerActor, NOW);

    expect(result.ok).toBe(false);
    expect(order.auditLog).toBeUndefined();
  });
});
