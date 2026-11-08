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
  makeMilestone,
  makeOrder,
  reviewerActor,
  sellerActor,
} from "./fixtures";
import { getAvailableEvents } from "../availableEvents";

function orderInState(
  status: OrderStatus,
  milestoneStatuses: MilestoneStatus[] = ["pending"],
  agreementOverrides: Partial<OrderAgreement> = {},
): Order {
  const amountKobo = 100_000 / milestoneStatuses.length;
  const milestones = milestoneStatuses.map((milestoneStatus, index) =>
    makeMilestone({
      id: `ms_${index + 1}`,
      position: index + 1,
      title: `Milestone ${index + 1}`,
      amountKobo,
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
    totalAmountKobo: 100_000,
    agreement: makeAgreement({
      milestones,
      acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
      ...agreementOverrides,
    }),
  });
}

function eventNames(order: Order, actor = buyerActor): string[] {
  return getAvailableEvents(order, actor).map((event) =>
    event.milestoneId
      ? `${event.type}:${event.milestoneId}`
      : event.type,
  );
}

describe("getAvailableEvents", () => {
  it("offers the seller send and cancel in draft", () => {
    const order = orderInState("draft");

    expect(eventNames(order, sellerActor)).toEqual([
      "send_agreement",
      "cancel_order",
    ]);
  });

  it("offers the buyer only cancel in draft", () => {
    const order = orderInState("draft");

    expect(eventNames(order, buyerActor)).toEqual(["cancel_order"]);
  });

  it("offers accept and cancel while awaiting acceptance", () => {
    const order = orderInState("awaiting_acceptance", ["pending"], {
      acceptedByBuyerAt: null,
    });

    expect(eventNames(order, buyerActor)).toEqual([
      "accept_agreement",
      "decline_agreement",
      "cancel_order",
    ]);
  });

  it("offers fund and cancel while awaiting funding", () => {
    const order = orderInState("awaiting_funding");

    expect(eventNames(order, buyerActor)).toEqual([
      "fund_order",
      "cancel_order",
    ]);
  });

  it("offers milestone start and submit to the seller in progress", () => {
    const order = orderInState("in_progress", ["pending"]);

    expect(eventNames(order, sellerActor)).toEqual([
      "start_milestone:ms_1",
      "submit_milestone:ms_1",
    ]);
  });

  it("offers approval and disputes to the buyer for a submitted milestone", () => {
    const order = orderInState("in_progress", ["submitted"]);

    expect(eventNames(order, buyerActor)).toEqual([
      "approve_milestone:ms_1",
      "request_milestone_changes:ms_1",
      "open_dispute",
      "open_dispute:ms_1",
    ]);
  });

  it("offers delivery only when every milestone is approved", () => {
    const order = orderInState("in_progress", ["approved"]);

    expect(eventNames(order, sellerActor)).toEqual(["mark_delivered"]);
  });

  it("offers confirm and dispute while awaiting delivery", () => {
    const order = orderInState("awaiting_delivery", ["approved"]);

    expect(eventNames(order, buyerActor)).toEqual([
      "confirm_delivery",
      "open_dispute",
    ]);
  });

  it("offers reviewer resolutions for a disputed milestone", () => {
    const order = orderInState("disputed", ["approved", "disputed"]);

    expect(eventNames(order, reviewerActor)).toEqual([
      "resolve_dispute_release:ms_2",
      "resolve_dispute_refund",
      "resolve_dispute_refund:ms_2",
    ]);
  });

  it("offers nothing on a completed order", () => {
    const order = orderInState("completed", ["approved"]);

    expect(eventNames(order, reviewerActor)).toEqual([]);
  });

  it("offers nothing to a buyer who is not a party", () => {
    const order = orderInState("awaiting_acceptance", ["pending"], {
      acceptedByBuyerAt: null,
    });
    const stranger = actorWithRole("usr_other_buyer", "buyer");

    expect(eventNames(order, stranger)).toEqual([]);
  });

  it("offers nothing to a reviewer while the order is in progress", () => {
    const order = orderInState("in_progress", ["submitted"]);

    expect(eventNames(order, reviewerActor)).toEqual([]);
  });

  it("does not mutate the order", () => {
    const order = orderInState("in_progress", ["pending"]);
    const snapshot = JSON.stringify(order);

    getAvailableEvents(order, sellerActor);

    expect(JSON.stringify(order)).toBe(snapshot);
  });
});
