import { describe, expect, it } from "vitest";

import { orders } from "@/data/orders";
import { needsReply, nextOrderAction } from "@/lib/nextAction";
import type { Inquiry, Order, User } from "@/types";

const base = orders.find((item) => item.id === "ord_1001") as Order;

function user(role: User["role"], id: string): User {
  return {
    id,
    fullName: role,
    email: "x@example.com",
    role,
    businessId: null,
    realm: "demo",
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

const buyer = user("buyer", base.buyerId);
const seller = user("seller", base.sellerId);
const reviewer = user("reviewer", "usr_reviewer_kemi");
const at = (status: Order["status"]): Order => ({ ...base, status });

describe("nextOrderAction", () => {
  it("only prompts the person whose turn it is", () => {
    expect(nextOrderAction(at("draft"), seller)).toMatch(/Send the agreement/);
    expect(nextOrderAction(at("draft"), buyer)).toBeNull();
    expect(nextOrderAction(at("awaiting_acceptance"), buyer)).toBe(
      "Review the agreement",
    );
    expect(nextOrderAction(at("awaiting_acceptance"), seller)).toBeNull();

    const accepted = orders.find((item) => item.id === "ord_1002") as Order;
    expect(
      nextOrderAction(accepted, user("buyer", accepted.buyerId)),
    ).toMatch(/Fund/);
    expect(
      nextOrderAction(accepted, user("seller", accepted.sellerId)),
    ).toBeNull();
  });

  it("does not prompt anyone on finished orders", () => {
    for (const status of ["completed", "cancelled"] as const) {
      for (const person of [buyer, seller, reviewer]) {
        expect(nextOrderAction(at(status), person)).toBeNull();
      }
    }
  });

  it("prompts reviewers for disputed orders only", () => {
    expect(nextOrderAction(at("disputed"), reviewer)).toBe("Review the dispute");
    expect(nextOrderAction(at("in_progress"), reviewer)).toBeNull();
  });
});

describe("needsReply", () => {
  const inquiry = (senderId: string, status: Inquiry["status"] = "open") =>
    ({ status, messages: [{ senderId }] }) as Inquiry;

  it("is true only when the other person wrote last in an open inquiry", () => {
    expect(needsReply(inquiry(buyer.id), seller)).toBe(true);
    expect(needsReply(inquiry(seller.id), seller)).toBe(false);
    expect(needsReply(inquiry(buyer.id, "converted"), seller)).toBe(false);
    expect(needsReply(inquiry(buyer.id), reviewer)).toBe(false);
  });
});
