import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Business, Order, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-realm-wall-${randomUUID()}.sqlite`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { GET as listOrders } from "@/app/api/orders/route";
import { GET as getOrder } from "@/app/api/orders/[id]/route";
import { POST as orderAction } from "@/app/api/orders/[id]/actions/route";
import { POST as realLogin } from "@/app/api/login/route";
import { GET as getTrackRecord } from "@/app/api/seller/track-record/route";
import { closeAllDemoStores, demoStore } from "@/server/store";

const DEMO_ORDER_ID = "ord_1001";
const NOW = "2026-11-12T12:00:00.000Z";

const realBuyer: User = {
  id: "usr_real_buyer",
  fullName: "Real Buyer",
  email: "buyer@real.example",
  role: "buyer",
  businessId: null,
  realm: "real",
  createdAt: NOW,
};

const realSeller: User = {
  id: "usr_real_seller",
  fullName: "Real Seller",
  email: "seller@real.example",
  role: "seller",
  businessId: null,
  realm: "real",
  createdAt: NOW,
};

const realBusiness: Business = {
  id: "biz_real_seller",
  ownerId: realSeller.id,
  name: "Real Seller Studio",
  category: "fashion",
  description: "A real-realm test business.",
  location: "Lagos, Nigeria",
  realm: "real",
};

const realOrder: Order = {
  id: "ord_real_1",
  reference: "TB-REAL-1",
  buyerId: realBuyer.id,
  sellerId: realSeller.id,
  businessId: realBusiness.id,
  title: "Real realm order",
  description: "A real-realm order.",
  quantity: 1,
  totalAmountKobo: 100_000,
  currency: "NGN",
  status: "awaiting_acceptance",
  version: 1,
  realm: "real",
  createdAt: NOW,
  updatedAt: NOW,
  agreement: null,
};

const demoBuyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

const demoSeller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

function actionRequest(id: string): Request {
  return new Request(`http://localhost/api/orders/${id}/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "accept_agreement" }),
  });
}

beforeAll(async () => {
  await demoStore.createUser(realBuyer, null);
  await demoStore.createUser(realSeller, null);
  await demoStore.createBusiness(realBusiness);
  await demoStore.setUserBusinessId(realSeller.id, realBusiness.id);
  await demoStore.createOrder(realOrder);
});

beforeEach(() => {
  auth.getSessionUser.mockReset();
});

afterAll(async () => {
  await closeAllDemoStores();
});

describe("realm wall", () => {
  it("blocks a real user from reading a demo order by id", async () => {
    auth.getSessionUser.mockResolvedValue(realBuyer);

    const response = await getOrder(
      new Request(`http://localhost/api/orders/${DEMO_ORDER_ID}`),
      context(DEMO_ORDER_ID),
    );

    expect(response.status).toBe(404);
  });

  it("blocks a real user from listing demo orders", async () => {
    auth.getSessionUser.mockResolvedValue(realBuyer);

    const response = await listOrders();
    const body = (await response.json()) as Order[];

    expect(response.status).toBe(200);
    expect(body.map((order) => order.id)).not.toContain(DEMO_ORDER_ID);
    expect(body.every((order) => order.realm === "real")).toBe(true);
  });

  it("blocks a real user from acting on a demo order", async () => {
    auth.getSessionUser.mockResolvedValue(realBuyer);

    const response = await orderAction(
      actionRequest(DEMO_ORDER_ID),
      context(DEMO_ORDER_ID),
    );

    expect(response.status).toBe(404);
  });

  it("blocks a real user from reading a demo seller track record", async () => {
    auth.getSessionUser.mockResolvedValue(realSeller);

    const response = await getTrackRecord(
      new Request(
        `http://localhost/api/seller/track-record?sellerId=${demoSeller.id}`,
      ),
    );

    expect(response.status).toBe(404);
  });

  it("blocks a demo user from reading a real order by id", async () => {
    auth.getSessionUser.mockResolvedValue(demoBuyer);

    const response = await getOrder(
      new Request(`http://localhost/api/orders/${realOrder.id}`),
      context(realOrder.id),
    );

    expect(response.status).toBe(404);
  });

  it("blocks a demo user from listing real orders", async () => {
    auth.getSessionUser.mockResolvedValue(demoBuyer);

    const response = await listOrders();
    const body = (await response.json()) as Order[];

    expect(response.status).toBe(200);
    expect(body.map((order) => order.id)).not.toContain(realOrder.id);
    expect(body.every((order) => order.realm === "demo")).toBe(true);
  });

  it("blocks a demo user from acting on a real order", async () => {
    auth.getSessionUser.mockResolvedValue(demoBuyer);

    const response = await orderAction(
      actionRequest(realOrder.id),
      context(realOrder.id),
    );

    expect(response.status).toBe(404);
  });

  it("blocks a demo account from the real login form", async () => {
    const response = await realLogin(
      new Request("http://localhost/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: demoBuyer.email,
          password: "any password",
        }),
      }),
    );

    expect(response.status).toBe(401);
  });

  it("blocks a demo user from reading a real seller track record", async () => {
    auth.getSessionUser.mockResolvedValue(demoSeller);

    const response = await getTrackRecord(
      new Request(
        `http://localhost/api/seller/track-record?sellerId=${realSeller.id}`,
      ),
    );

    expect(response.status).toBe(404);
  });
});
