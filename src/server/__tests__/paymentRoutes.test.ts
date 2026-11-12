import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Order, PaymentRecord, User } from "@/types";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  store: {
    getOrders: vi.fn(),
    getOrder: vi.fn(),
    getPayments: vi.fn(),
    createPayment: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/server/store", () => ({ demoStore: mocks.store }));

import { GET as getPaymentsRoute } from "@/app/api/payments/route";
import { GET as getPaymentRoute } from "@/app/api/payments/[id]/route";
import { POST as fundOrderRoute } from "@/app/api/orders/[id]/fund/route";

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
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

const order1003: Order = {
  id: "ord_1003",
  reference: "TB-2026-1003",
  buyerId: buyer.id,
  sellerId: seller.id,
  businessId: "biz_amara",
  title: "Ankara Two-Piece",
  description: "Ankara top and trousers.",
  quantity: 1,
  totalAmountKobo: 9_500_000,
  currency: "NGN",
  status: "in_progress",
  version: 1,
  realm: "demo",
  createdAt: "2026-10-10T13:10:00.000Z",
  updatedAt: "2026-11-04T18:25:00.000Z",
  agreement: null,
};

const order1002: Order = {
  ...order1003,
  id: "ord_1002",
  reference: "TB-2026-1002",
  buyerId: "usr_buyer_david",
  sellerId: otherSeller.id,
  businessId: "biz_tunde",
  totalAmountKobo: 4_200_000,
  status: "awaiting_funding",
};

const payment1003: PaymentRecord = {
  id: "pay_1003",
  orderId: order1003.id,
  milestoneId: null,
  type: "funding",
  amountKobo: order1003.totalAmountKobo,
  currency: "NGN",
  status: "succeeded",
  reference: "pay_ref_1003",
  eventId: "evt_1003",
  simulated: true,
  createdAt: "2026-10-12T09:00:00.000Z",
};

const payment1002: PaymentRecord = {
  ...payment1003,
  id: "pay_1002",
  orderId: order1002.id,
  amountKobo: order1002.totalAmountKobo,
  reference: "pay_ref_1002",
  eventId: null,
};

function request(url: string, method = "GET"): Request {
  return new Request(url, { method });
}

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.store.getOrders.mockReturnValue([]);
  mocks.store.getOrder.mockReturnValue(null);
  mocks.store.getPayments.mockReturnValue([]);
});

describe("GET /api/payments", () => {
  it("returns 401 without a demo session", async () => {
    mocks.getSessionUser.mockResolvedValue(null);

    const response = await getPaymentsRoute(
      request("http://test/api/payments"),
    );

    expect(response.status).toBe(401);
  });

  it("returns the payments for a visible order", async () => {
    mocks.getSessionUser.mockResolvedValue(seller);
    mocks.store.getOrder.mockReturnValue(order1003);
    mocks.store.getPayments.mockReturnValue([payment1003, payment1002]);

    const response = await getPaymentsRoute(
      request("http://test/api/payments?orderId=ord_1003"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([payment1003]);
  });

  it("returns 403 when the user is not a party to the order", async () => {
    mocks.getSessionUser.mockResolvedValue(otherSeller);
    mocks.store.getOrder.mockReturnValue(order1003);

    const response = await getPaymentsRoute(
      request("http://test/api/payments?orderId=ord_1003"),
    );

    expect(response.status).toBe(403);
  });

  it("returns 404 when the order does not exist", async () => {
    mocks.getSessionUser.mockResolvedValue(seller);

    const response = await getPaymentsRoute(
      request("http://test/api/payments?orderId=ord_missing"),
    );

    expect(response.status).toBe(404);
  });

  it("filters payments by visibility when no orderId is given", async () => {
    mocks.getSessionUser.mockResolvedValue(seller);
    mocks.store.getOrders.mockReturnValue([order1003, order1002]);
    mocks.store.getPayments.mockReturnValue([payment1003, payment1002]);

    const response = await getPaymentsRoute(
      request("http://test/api/payments"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([payment1003]);
  });

  it("lets a reviewer see every payment", async () => {
    mocks.getSessionUser.mockResolvedValue(reviewer);
    mocks.store.getOrders.mockReturnValue([order1003, order1002]);
    mocks.store.getPayments.mockReturnValue([payment1003, payment1002]);

    const response = await getPaymentsRoute(
      request("http://test/api/payments"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([payment1003, payment1002]);
  });
});

describe("GET /api/payments/[id]", () => {
  async function call(id: string) {
    return getPaymentRoute(request(`http://test/api/payments/${id}`), {
      params: Promise.resolve({ id }),
    });
  }

  it("returns 401 without a demo session", async () => {
    mocks.getSessionUser.mockResolvedValue(null);

    const response = await call("pay_1003");

    expect(response.status).toBe(401);
  });

  it("returns 404 when the payment does not exist", async () => {
    mocks.getSessionUser.mockResolvedValue(seller);

    const response = await call("pay_missing");

    expect(response.status).toBe(404);
  });

  it("returns 403 when the user is not a party to the order", async () => {
    mocks.getSessionUser.mockResolvedValue(otherSeller);
    mocks.store.getPayments.mockReturnValue([payment1003]);
    mocks.store.getOrder.mockReturnValue(order1003);

    const response = await call(payment1003.id);

    expect(response.status).toBe(403);
  });

  it("returns the payment for a party", async () => {
    mocks.getSessionUser.mockResolvedValue(seller);
    mocks.store.getPayments.mockReturnValue([payment1003]);
    mocks.store.getOrder.mockReturnValue(order1003);

    const response = await call(payment1003.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(payment1003);
  });

  it("lets a reviewer see the payment", async () => {
    mocks.getSessionUser.mockResolvedValue(reviewer);
    mocks.store.getPayments.mockReturnValue([payment1003]);
    mocks.store.getOrder.mockReturnValue(order1003);

    const response = await call(payment1003.id);

    expect(response.status).toBe(200);
  });
});

describe("POST /api/orders/[id]/fund", () => {
  async function call(id: string) {
    return fundOrderRoute(
      request(`http://test/api/orders/${id}/fund`, "POST"),
      { params: Promise.resolve({ id }) },
    );
  }

  it("returns the created payment directly", async () => {
    mocks.getSessionUser.mockResolvedValue({
      ...buyer,
      id: order1002.buyerId,
    });
    mocks.store.getOrder.mockReturnValue(order1002);
    mocks.store.createPayment.mockImplementation(
      (payment: PaymentRecord) => payment,
    );

    const response = await call(order1002.id);
    const body = (await response.json()) as PaymentRecord & {
      payment?: unknown;
    };

    expect(response.status).toBe(201);
    expect(body.id).toBeTruthy();
    expect(body.orderId).toBe(order1002.id);
    expect(body.amountKobo).toBe(order1002.totalAmountKobo);
    expect(body.payment).toBeUndefined();
  });

  it("reuses an existing pending funding payment instead of creating another", async () => {
    mocks.getSessionUser.mockResolvedValue({
      ...buyer,
      id: order1002.buyerId,
    });
    mocks.store.getOrder.mockReturnValue(order1002);
    const pendingPayment: PaymentRecord = {
      ...payment1002,
      id: "pay_pending_1002",
      reference: "pay_ref_pending_1002",
      status: "pending",
      eventId: null,
    };
    mocks.store.getPayments.mockReturnValue([pendingPayment]);
    mocks.store.createPayment.mockImplementation(
      (payment: PaymentRecord) => payment,
    );

    const response = await call(order1002.id);
    const body = (await response.json()) as PaymentRecord;

    expect(response.status).toBe(200);
    expect(body.id).toBe(pendingPayment.id);
    expect(mocks.store.createPayment).not.toHaveBeenCalled();
  });
});
