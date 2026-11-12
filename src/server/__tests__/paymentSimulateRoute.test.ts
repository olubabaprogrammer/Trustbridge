import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-simulate-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as simulateRoute } from "@/app/api/payments/simulate/route";
import { getOrderPaymentLedger } from "@/server/payments";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";

function simulateRequest(body: unknown): Request {
  return new Request("http://localhost/api/payments/simulate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  vi.stubEnv("PAYMENT_PROVIDER", "simulated");
  await demoStore.reset("2026-11-06T12:00:00.000Z");
  auth.getSessionUser.mockReset();
  auth.getSessionUser.mockResolvedValue({
    id: "usr_buyer_david",
    role: "buyer",
    businessId: null,
    realm: "demo",
    createdAt: "2026-11-06T12:00:00.000Z",
  });
});

describe("simulated payment provider switch", () => {
  it("refuses when the payment provider is not simulated", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "real");

    const response = await simulateRoute(
      simulateRequest({ paymentId: "pay_seed_1003_funding", status: "succeeded" }),
    );

    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe("SIMULATION_DISABLED");
  });
});

describe("simulated payment status transitions", () => {
  it("rejects failing a payment that has already succeeded", async () => {
    const order = await demoStore.getOrder("ord_1002");

    if (!order) {
      throw new Error("ord_1002 is missing");
    }

    const payment = await demoStore.createPayment({
      id: "pay_sim_1002",
      orderId: order.id,
      milestoneId: null,
      type: "funding",
      amountKobo: order.totalAmountKobo,
      currency: "NGN",
      status: "succeeded",
      reference: "pay_sim_1002",
      eventId: "evt_sim_1002",
      simulated: true,
      createdAt: "2026-11-06T12:00:00.000Z",
    });
    await demoStore.appendLedgerEntry({
      id: "led_sim_1002",
      paymentReference: payment.reference,
      orderId: order.id,
      milestoneId: null,
      type: "funded",
      amountKobo: payment.amountKobo,
      idempotencyKey: `funding:${payment.reference}`,
      createdAt: "2026-11-06T12:00:00.000Z",
    });

    const ledgerBefore = (await getOrderPaymentLedger(order.id)).summary;

    const response = await simulateRoute(
      simulateRequest({ paymentId: payment.id, status: "failed" }),
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as { code: string; error: string };
    expect(body.code).toBe("PAYMENT_ALREADY_SUCCEEDED");
    expect(body.error).toMatch(/already succeeded/i);
    expect(
      (await demoStore.getPaymentByReference(payment.reference))?.status,
    ).toBe("succeeded");
    expect((await getOrderPaymentLedger(order.id)).summary).toEqual(ledgerBefore);
  });
});
