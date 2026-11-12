import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  Order,
  OrderPaymentLedger,
  PaymentEvent,
  PaymentRecord,
  User,
} from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-journey-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as createOrderRoute } from "@/app/api/orders/route";
import { POST as orderAction } from "@/app/api/orders/[id]/actions/route";
import { POST as fundOrderRoute } from "@/app/api/orders/[id]/fund/route";
import { POST as receivePaymentEvent } from "@/app/api/payments/events/route";
import { GET as getLedgerRoute } from "@/app/api/payments/ledger/route";
import { POST as simulatePaymentRoute } from "@/app/api/payments/simulate/route";
import { createSimulatedReleaseEvent } from "@/server/payments/simulatedProvider";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";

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

const otherBuyer: User = {
  id: "usr_buyer_david",
  fullName: "David Adeyemi",
  email: "david.adeyemi@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-02-01T10:00:00.000Z",
};

function futureDate(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function jsonRequest(url: string, body: unknown, method = "POST"): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function orderContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function performAction(orderId: string, body: unknown) {
  return orderAction(
    jsonRequest(`http://localhost/api/orders/${orderId}/actions`, body),
    orderContext(orderId),
  );
}

function sign(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

const draft = {
  buyerId: buyer.id,
  title: "Journey Test Dress",
  description: "A two-milestone dress for the full Block 6 proof journey.",
  quantity: "1",
  totalPrice: "1000",
  deliveryDeadline: futureDate(30),
  acceptanceCriteria: "Both milestones match the agreed measurements.",
  cancellationTerms: "Cancel before simulated funding.",
  refundTerms: "Unapproved milestones are refunded in simulation.",
  milestones: [
    {
      title: "Design and fabric",
      amount: "600",
      dueDate: futureDate(10),
    },
    {
      title: "Sewing and finishing",
      amount: "400",
      dueDate: futureDate(20),
    },
  ],
  timeZone: "UTC",
};

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  vi.stubEnv("PAYMENT_PROVIDER", "simulated");
  vi.clearAllMocks();
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.unstubAllEnvs();
});

describe("full Block 6 journey", () => {
  it("runs seller -> buyer -> funding -> evidence -> approvals -> delivery -> completion", async () => {
    auth.getSessionUser.mockResolvedValue(seller);

    const createResponse = await createOrderRoute(
      jsonRequest("http://localhost/api/orders", draft),
    );
    const created = (await createResponse.json()) as Order;

    expect(createResponse.status).toBe(201);
    expect(created.status).toBe("draft");

    const orderId = created.id;
    const firstMilestone = created.agreement?.milestones[0];
    const secondMilestone = created.agreement?.milestones[1];

    expect(firstMilestone).toBeDefined();
    expect(secondMilestone).toBeDefined();

    if (!firstMilestone || !secondMilestone) {
      return;
    }

    auth.getSessionUser.mockResolvedValue(seller);
    let response = await performAction(orderId, { type: "send_agreement" });
    let body = (await response.json()) as { order: Order };
    expect(response.status).toBe(200);
    expect(body.order.status).toBe("awaiting_acceptance");

    auth.getSessionUser.mockResolvedValue(buyer);
    response = await performAction(orderId, { type: "accept_agreement" });
    body = (await response.json()) as { order: Order };
    expect(response.status).toBe(200);
    expect(body.order.status).toBe("awaiting_funding");

    auth.getSessionUser.mockResolvedValue(buyer);
    response = await fundOrderRoute(
      new Request(`http://localhost/api/orders/${orderId}/fund`, {
        method: "POST",
      }),
      orderContext(orderId),
    );
    const payment = (await response.json()) as PaymentRecord;
    expect(response.status).toBe(201);

    auth.getSessionUser.mockResolvedValue(buyer);
    response = await simulatePaymentRoute(
      jsonRequest("http://localhost/api/payments/simulate", {
        paymentId: payment.id,
        status: "succeeded",
      }),
    );
    body = (await response.json()) as { order: Order };
    expect(response.status).toBe(200);
    expect(body.order.status).toBe("in_progress");

    for (const milestone of [firstMilestone, secondMilestone]) {
      auth.getSessionUser.mockResolvedValue(seller);
      response = await performAction(orderId, {
        type: "submit_milestone",
        milestoneId: milestone.id,
        evidence: { note: `Evidence for ${milestone.title}` },
      });
      body = (await response.json()) as { order: Order };
      expect(response.status).toBe(200);

      auth.getSessionUser.mockResolvedValue(buyer);
      response = await performAction(orderId, {
        type: "approve_milestone",
        milestoneId: milestone.id,
      });
      body = (await response.json()) as { order: Order };
      expect(response.status).toBe(200);

      expect(
        body.order.agreement?.milestones.find(
          (item) => item.id === milestone.id,
        )?.status,
      ).toBe("approved");
    }

    auth.getSessionUser.mockResolvedValue(seller);
    response = await performAction(orderId, { type: "mark_delivered" });
    body = (await response.json()) as { order: Order };
    expect(response.status).toBe(200);
    expect(body.order.status).toBe("awaiting_delivery");

    auth.getSessionUser.mockResolvedValue(buyer);
    response = await performAction(orderId, { type: "confirm_delivery" });
    body = (await response.json()) as { order: Order };
    expect(response.status).toBe(200);
    expect(body.order.status).toBe("completed");

    auth.getSessionUser.mockResolvedValue(buyer);
    response = await getLedgerRoute(
      new Request(
        `http://localhost/api/payments/ledger?orderId=${orderId}`,
      ),
    );
    const ledger = (await response.json()) as OrderPaymentLedger;

    expect(response.status).toBe(200);
    expect(ledger.summary).toEqual({
      fundedKobo: 100_000,
      releasedKobo: 100_000,
      refundedKobo: 0,
      heldKobo: 0,
    });
    expect(ledger.entries).toHaveLength(3);
    expect(ledger.entries.filter((entry) => entry.type === "released")).toHaveLength(2);
  });

  it("rejects approving before evidence is submitted", async () => {
    auth.getSessionUser.mockResolvedValue(otherBuyer);
    let response = await fundOrderRoute(
      new Request("http://localhost/api/orders/ord_1002/fund", {
        method: "POST",
      }),
      orderContext("ord_1002"),
    );
    const payment = (await response.json()) as PaymentRecord;

    response = await simulatePaymentRoute(
      jsonRequest("http://localhost/api/payments/simulate", {
        paymentId: payment.id,
        status: "succeeded",
      }),
    );

    auth.getSessionUser.mockResolvedValue(otherBuyer);
    response = await performAction("ord_1002", {
      type: "approve_milestone",
      milestoneId: "ms_1002_1",
    });
    const body = (await response.json()) as { guard?: string };

    expect(response.status).toBe(409);
    expect(body.guard).toBe("MILESTONE_WRONG_STATUS");
  });

  it("rejects approval from the seller", async () => {
    auth.getSessionUser.mockResolvedValue(seller);

    const response = await performAction("ord_1003", {
      type: "approve_milestone",
      milestoneId: "ms_1003_2",
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      code: "NOT_ALLOWED_FOR_ROLE",
    });
  });

  it("rejects a second approval and releases only once", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const first = await performAction("ord_1003", {
      type: "approve_milestone",
      milestoneId: "ms_1003_2",
    });
    const second = await performAction("ord_1003", {
      type: "approve_milestone",
      milestoneId: "ms_1003_2",
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({
      code: "GUARD_FAILED",
      guard: "MILESTONE_WRONG_STATUS",
    });
    expect(
      (await demoStore.getLedgerEntries()).filter(
          (entry) =>
            entry.orderId === "ord_1003" &&
            entry.milestoneId === "ms_1003_2" &&
            entry.type === "released",
        ),
    ).toHaveLength(1);
  });

  it("ignores a second signed release event for the same milestone", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const approved = await performAction("ord_1003", {
      type: "approve_milestone",
      milestoneId: "ms_1003_2",
    });

    expect(approved.status).toBe(200);

    const payment = await demoStore.getPaymentByReference(
      "pay_release_ord_1003_ms_1003_2",
    );

    expect(payment).not.toBeNull();

    if (!payment) {
      return;
    }

    const { rawBody, signature } = createSimulatedReleaseEvent(payment);
    const response = await receivePaymentEvent(
      new Request("http://localhost/api/payments/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-payment-signature": signature,
        },
        body: rawBody,
      }),
    );

    expect(response.status).toBe(200);
    expect(
      (await demoStore.getLedgerEntries()).filter(
          (entry) =>
            entry.orderId === "ord_1003" &&
            entry.milestoneId === "ms_1003_2" &&
            entry.type === "released",
        ),
    ).toHaveLength(1);
  });

  it("rejects confirming delivery before all milestones are approved", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await performAction("ord_1003", {
      type: "confirm_delivery",
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: "INVALID_TRANSITION",
    });
  });

  it("rejects an unrelated buyer approving", async () => {
    auth.getSessionUser.mockResolvedValue(otherBuyer);

    const response = await performAction("ord_1003", {
      type: "approve_milestone",
      milestoneId: "ms_1003_2",
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      code: "ACTOR_NOT_PARTY",
    });
  });

  it("rejects a forged release event", async () => {
    const payment = await demoStore.getPaymentByReference(
      "pay_seed_1003_ms_1003_1",
    );

    expect(payment).not.toBeNull();

    const event: PaymentEvent = {
      eventId: "evt_forged_journey",
      paymentReference: payment?.reference ?? "pay_missing",
      type: "release.succeeded",
      amountKobo: payment?.amountKobo ?? 3_500_000,
      currency: "NGN",
      timestamp: new Date().toISOString(),
    };
    const rawBody = JSON.stringify(event);
    const response = await receivePaymentEvent(
      new Request("http://localhost/api/payments/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-payment-signature": sign(rawBody, "wrong-secret"),
        },
        body: rawBody,
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "INVALID_SIGNATURE",
    });
  });
});
