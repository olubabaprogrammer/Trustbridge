import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OrderPaymentLedger, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-ledger-route-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { GET as getLedgerRoute } from "@/app/api/payments/ledger/route";
import { demoStore } from "@/server/store";

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

const otherSeller: User = {
  id: "usr_seller_tunde",
  fullName: "Tunde Balogun",
  email: "tunde@tundestudio.example",
  role: "seller",
  businessId: "biz_tunde",
  realm: "demo",
  createdAt: "2025-08-19T10:00:00.000Z",
};

const reviewer: User = {
  id: "usr_reviewer_kemi",
  fullName: "Kemi Lawal",
  email: "kemi@trustbridge.example",
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2025-09-01T09:00:00.000Z",
};

function request(query = "") {
  return new Request(`http://localhost/api/payments/ledger${query}`);
}

beforeEach(async () => {
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.clearAllMocks();
});

describe("GET /api/payments/ledger", () => {
  it("returns 401 without a demo session", async () => {
    auth.getSessionUser.mockResolvedValue(null);

    const response = await getLedgerRoute(request("?orderId=ord_1003"));

    expect(response.status).toBe(401);
  });

  it("returns 400 without an order id", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await getLedgerRoute(request());

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "ORDER_ID_REQUIRED",
    });
  });

  it("returns 404 for an unknown order", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await getLedgerRoute(request("?orderId=ord_missing"));

    expect(response.status).toBe(404);
  });

  it("returns 403 for a user who is not a party", async () => {
    auth.getSessionUser.mockResolvedValue(otherSeller);

    const response = await getLedgerRoute(request("?orderId=ord_1003"));

    expect(response.status).toBe(403);
  });

  it("returns ledger totals and entries for a party", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await getLedgerRoute(request("?orderId=ord_1003"));
    const body = (await response.json()) as OrderPaymentLedger;

    expect(response.status).toBe(200);
    expect(body.summary).toEqual({
      fundedKobo: 9_500_000,
      releasedKobo: 3_500_000,
      refundedKobo: 0,
      heldKobo: 6_000_000,
    });
    expect(body.entries).toHaveLength(2);
    expect(body.entries[0]).toMatchObject({ type: "funded" });
    expect(body.entries[1]).toMatchObject({ type: "released" });
  });

  it("lets a reviewer read any order ledger", async () => {
    auth.getSessionUser.mockResolvedValue(reviewer);

    const response = await getLedgerRoute(request("?orderId=ord_1005"));
    const body = (await response.json()) as OrderPaymentLedger;

    expect(response.status).toBe(200);
    expect(body.summary.heldKobo).toBe(9_000_000);
  });
});
