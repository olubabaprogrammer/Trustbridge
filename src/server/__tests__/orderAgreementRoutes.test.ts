import { describe, expect, it, vi } from "vitest";
import type { User } from "@/types";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  store: {
    getUsers: vi.fn(),
    getOrders: vi.fn(),
    createOrder: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/server/store", () => ({ demoStore: mocks.store }));

import { POST as createOrderRoute } from "@/app/api/orders/route";

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

function request(body: unknown): Request {
  return new Request("http://test/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/orders validation shape", () => {
  it("returns one coded entry per field with the plain message", async () => {
    mocks.getSessionUser.mockResolvedValue(seller);

    const response = await createOrderRoute(
      request({ timeZone: "Africa/Lagos" }),
    );
    const body = (await response.json()) as {
      error: string;
      code: string;
      fieldErrors: Record<string, { code: string; message: string }>;
    };

    expect(response.status).toBe(400);
    expect(body.code).toBe("VALIDATION_FAILED");
    expect(body.error).toBe("Fix 10 fields before saving.");
    expect(body.fieldErrors.title).toEqual({
      code: "REQUIRED",
      message: "Order title is required. Enter a short name for the order.",
    });
    expect(body.fieldErrors.milestones).toEqual({
      code: "MILESTONE_REQUIRED",
      message:
        "At least one milestone is required. Choose “Add milestone” to add the first paid step.",
    });
    expect(mocks.store.createOrder).not.toHaveBeenCalled();
  });

  it("uses the submitted timezone when the date is today in Lagos", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-07T22:30:00.000Z"));

    try {
      mocks.getSessionUser.mockResolvedValue(seller);
      mocks.store.getUsers.mockReturnValue([buyer]);
      mocks.store.getOrders.mockReturnValue([]);
      mocks.store.createOrder.mockImplementation((order) => order);

      const response = await createOrderRoute(
        request({
          buyerId: buyer.id,
          title: "Wedding suit",
          description: "Navy two-piece suit.",
          quantity: "1",
          totalPrice: "100000",
          deliveryDeadline: "2026-11-07",
          acceptanceCriteria: "Fits the approved measurements.",
          cancellationTerms: "Cancel before funding.",
          refundTerms: "Unapproved milestones are refunded.",
          milestones: [
            {
              title: "Design",
              amount: "100000",
              dueDate: "2026-11-07",
            },
          ],
          timeZone: "Africa/Lagos",
        }),
      );

      expect(response.status).toBe(201);
      expect(mocks.store.createOrder).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
