import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Order, PaymentRecord, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-delivery-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as orderAction } from "@/app/api/orders/[id]/actions/route";
import { getOrderPaymentLedger } from "@/server/payments";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";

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

const david: User = {
  ...buyer,
  id: "usr_buyer_david",
  fullName: "David Adeyemi",
  email: "david.adeyemi@example.com",
};

function routeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function performAction(orderId: string, body: unknown) {
  return orderAction(
    new Request(`http://localhost/api/orders/${orderId}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    routeContext(orderId),
  );
}

async function makeAwaitingDeliveryOrder(): Promise<Order> {
  const seed = await demoStore.getOrder("ord_1004");

  if (!seed?.agreement) {
    throw new Error("Expected the seeded order.");
  }

  return {
    ...seed,
    id: "ord_delivery",
    reference: "TB-TEST-DELIVERY",
    buyerId: buyer.id,
    sellerId: seller.id,
    businessId: "biz_amara",
    totalAmountKobo: 100_000,
    status: "awaiting_delivery",
    auditLog: [
      {
        id: "aud_delivery_marked",
        orderId: "ord_delivery",
        actorId: seller.id,
        actorRole: "seller",
        action: "delivery.marked",
        event: "mark_delivered",
        description: "Seller marked the order as delivered.",
        milestoneId: null,
        fromStatus: "in_progress",
        toStatus: "awaiting_delivery",
        createdAt: "2026-10-27T09:00:00.000Z",
      },
    ],
    agreement: {
      ...seed.agreement,
      id: "agr_delivery",
      orderId: "ord_delivery",
      milestones: [
        {
          ...seed.agreement.milestones[0],
          id: "ms_delivery_1",
          agreementId: "agr_delivery",
          orderId: "ord_delivery",
          position: 1,
          title: "Final handover",
          amountKobo: 100_000,
          status: "approved",
          submittedAt: "2026-11-01T09:00:00.000Z",
          approvedAt: "2026-11-02T09:00:00.000Z",
        },
      ],
    },
  };
}

async function addFunding(order: Order): Promise<void> {
  const reference = "pay_delivery_funding";
  const payment: PaymentRecord = {
    id: reference,
    orderId: order.id,
    milestoneId: null,
    type: "funding",
    amountKobo: order.totalAmountKobo,
    currency: "NGN",
    status: "succeeded",
    reference,
    eventId: "evt_delivery_funding",
    simulated: true,
    createdAt: "2026-11-01T08:00:00.000Z",
  };

  await demoStore.createPayment(payment);
  await demoStore.appendLedgerEntry({
    id: "led_delivery_funding",
    paymentReference: reference,
    orderId: order.id,
    milestoneId: null,
    type: "funded",
    amountKobo: order.totalAmountKobo,
    idempotencyKey: `funding:${reference}`,
    createdAt: payment.createdAt,
  });
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.unstubAllEnvs();
});

describe("delivery and completion", () => {
  it("lets the seller mark a fully approved order delivered", async () => {
    const seed = await demoStore.getOrder("ord_1004");

    if (!seed) {
      throw new Error("Expected the seeded order.");
    }

    await demoStore.updateOrder(
      { ...seed, status: "in_progress" },
      seed.version,
    );
    auth.getSessionUser.mockResolvedValue({
      ...seller,
      id: "usr_seller_tunde",
      fullName: "Tunde Balogun",
      businessId: "biz_tunde",
    });

    const response = await performAction("ord_1004", {
      type: "mark_delivered",
    });
    const body = (await response.json()) as { order: Order };

    expect(response.status).toBe(200);
    expect(body.order.status).toBe("awaiting_delivery");
  });

  it("confirms delivery and releases the remaining held balance", async () => {
    const order = await makeAwaitingDeliveryOrder();
    await demoStore.createOrder(order);
    await addFunding(order);
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await performAction(order.id, {
      type: "confirm_delivery",
    });
    const body = (await response.json()) as { order: Order };
    const ledger = await getOrderPaymentLedger(order.id);

    expect(response.status).toBe(200);
    expect(body.order.status).toBe("completed");
    expect(ledger.summary.heldKobo).toBe(0);
    expect(ledger.summary.releasedKobo).toBe(100_000);
    expect(
      (await demoStore.getSellerTrustEvents()).filter(
        (event) => event.orderId === "ord_delivery",
      ),
    ).toEqual([
      expect.objectContaining({
        sourceKey: "order:ord_delivery:completed",
        sellerId: seller.id,
        kind: "completed",
        timing: "on_time",
      }),
    ]);
    expect(ledger.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "released",
          milestoneId: null,
          amountKobo: 100_000,
          idempotencyKey: "release:ord_delivery:order",
        }),
      ]),
    );
  });

  it("confirms the fresh seeded ord_1004 as on time exactly once", async () => {
    auth.getSessionUser.mockResolvedValue(david);

    const first = await performAction("ord_1004", {
      type: "confirm_delivery",
    });
    const second = await performAction("ord_1004", {
      type: "confirm_delivery",
    });
    const body = (await first.json()) as { order: Order };
    const events = (await demoStore.getSellerTrustEvents()).filter(
      (event) => event.orderId === "ord_1004",
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(body.order.status).toBe("completed");
    expect(events).toEqual([
      expect.objectContaining({
        kind: "completed",
        timing: "on_time",
        deadlineDate: "2026-10-28",
        deliveredDate: "2026-10-26",
        sourceKey: "order:ord_1004:completed",
      }),
    ]);
  });

  it("records a buyer cancellation through the real action route once", async () => {
    auth.getSessionUser.mockResolvedValue(david);

    const first = await performAction("ord_1002", { type: "cancel_order" });
    const second = await performAction("ord_1002", { type: "cancel_order" });
    const events = (await demoStore.getSellerTrustEvents()).filter(
      (event) => event.orderId === "ord_1002",
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(events).toEqual([
      expect.objectContaining({
        kind: "cancelled",
        cancelledBy: "buyer",
        fromStatus: "awaiting_funding",
        sourceKey: "order:ord_1002:cancelled",
      }),
    ]);
  });

  it("records a seller cancellation through the real action route once", async () => {
    auth.getSessionUser.mockResolvedValue(seller);

    const first = await performAction("ord_1001", { type: "cancel_order" });
    const second = await performAction("ord_1001", { type: "cancel_order" });
    const events = (await demoStore.getSellerTrustEvents()).filter(
      (event) => event.orderId === "ord_1001",
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(events).toEqual([
      expect.objectContaining({
        kind: "cancelled",
        cancelledBy: "seller",
        fromStatus: "awaiting_acceptance",
        sourceKey: "order:ord_1001:cancelled",
      }),
    ]);
  });

  it("records a buyer agreement decline as one cancellation", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const first = await performAction("ord_1001", {
      type: "decline_agreement",
    });
    const second = await performAction("ord_1001", {
      type: "decline_agreement",
    });
    const events = (await demoStore.getSellerTrustEvents()).filter(
      (event) => event.orderId === "ord_1001",
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(events).toEqual([
      expect.objectContaining({
        kind: "cancelled",
        cancelledBy: "buyer",
        fromStatus: "awaiting_acceptance",
        sourceKey: "order:ord_1001:cancelled",
      }),
    ]);
  });

  it("rejects confirming delivery before every milestone is approved", async () => {
    const order = await makeAwaitingDeliveryOrder();
    const notReady: Order = {
      ...order,
      id: "ord_not_ready",
      reference: "TB-TEST-NOT-READY",
      agreement: order.agreement
        ? {
            ...order.agreement,
            orderId: "ord_not_ready",
            milestones: order.agreement.milestones.map((milestone) => ({
              ...milestone,
              orderId: "ord_not_ready",
              status: "pending",
              submittedAt: null,
              approvedAt: null,
            })),
          }
        : null,
    };

    await demoStore.createOrder(notReady);
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await performAction(notReady.id, {
      type: "confirm_delivery",
    });
    const body = (await response.json()) as {
      code?: string;
      guard?: string;
    };

    expect(response.status).toBe(409);
    expect(body).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONES_NOT_APPROVED",
    });
    expect((await demoStore.getOrder(notReady.id))?.status).toBe("awaiting_delivery");
  });
});
