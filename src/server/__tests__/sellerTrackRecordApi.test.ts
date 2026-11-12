import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-track-record-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { GET as getTrackRecord } from "@/app/api/seller/track-record/route";
import { demoStore } from "@/server/store";
import type { SellerTrackRecord } from "@/types/sellers";

const NOW = "2026-11-06T12:00:00.000Z";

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

const reviewer: User = {
  id: "usr_reviewer_kemi",
  fullName: "Kemi Lawal",
  email: "kemi@trustbridge.example",
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2025-07-01T07:00:00.000Z",
};

function request(query = "") {
  return new Request(
    `http://localhost/api/seller/track-record${query}`,
  );
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
  auth.getSessionUser.mockReset();
  await demoStore.reset(NOW);
});

afterEach(async () => {
  vi.useRealTimers();
});

describe("GET /api/seller/track-record", () => {
  it("returns 401 for an anonymous request", async () => {
    auth.getSessionUser.mockResolvedValue(null);

    const response = await getTrackRecord(request());

    expect(response.status).toBe(401);
  });

  it("returns 403 for a buyer", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await getTrackRecord(request());

    expect(response.status).toBe(403);
  });

  it("returns the seller's own events with reasons and order details", async () => {
    auth.getSessionUser.mockResolvedValue(seller);

    const response = await getTrackRecord(request());
    const body = (await response.json()) as SellerTrackRecord;
    const sourceEvent = (
      await demoStore.getSellerTrustEventsBySellerId(seller.id)
    ).find((event) => event.kind === "completed");
    const order = sourceEvent
      ? await demoStore.getOrder(sourceEvent.orderId)
      : null;
    const row = sourceEvent
      ? body.events.find((event) => event.id === sourceEvent.id)
      : null;

    expect(response.status).toBe(200);
    expect(body.seller).toEqual({
      sellerId: seller.id,
      businessId: "biz_amara",
      sellerName: "Amara Okafor",
    });
    expect(body.events).toHaveLength(
      (await demoStore.getSellerTrustEventsBySellerId(seller.id)).length,
    );
    expect(row).toMatchObject({
      kind: "completed",
      orderReference: order?.reference,
      orderTitle: order?.title,
      orderValueKobo: order?.totalAmountKobo,
      occurredAt: sourceEvent?.occurredAt,
      countedInPublicStats: true,
    });
    expect(row?.countsToward).toContain("completed");
    expect(row?.reason).toContain("Counted");
  });

  it("returns 403 when a seller asks for another seller", async () => {
    auth.getSessionUser.mockResolvedValue(seller);

    const response = await getTrackRecord(
      request("?sellerId=usr_seller_tunde"),
    );

    expect(response.status).toBe(403);
  });

  it("lets a reviewer read a given seller's record", async () => {
    auth.getSessionUser.mockResolvedValue(reviewer);

    const response = await getTrackRecord(
      request("?sellerId=usr_seller_amara"),
    );
    const body = (await response.json()) as SellerTrackRecord;

    expect(response.status).toBe(200);
    expect(body.seller.sellerId).toBe("usr_seller_amara");
    expect(body.events.length).toBeGreaterThan(0);
    expect(body.events.every((event) => event.reason.length > 0)).toBe(
      true,
    );
  });

  it("requires a seller id from a reviewer", async () => {
    auth.getSessionUser.mockResolvedValue(reviewer);

    const response = await getTrackRecord(request());

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "SELLER_ID_REQUIRED",
    });
  });

  it("returns 404 for an unknown seller", async () => {
    auth.getSessionUser.mockResolvedValue(reviewer);

    const response = await getTrackRecord(
      request("?sellerId=usr_seller_missing"),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      code: "SELLER_NOT_FOUND",
    });
  });
});
