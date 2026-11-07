import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/store", () => ({
  demoStore: {
    createPayment: (payment: unknown) => payment,
  },
}));

import { paymentProvider } from "@/server/payments";

describe("payment provider interface", () => {
  it("creates a funding payment with a UUID reference", async () => {
    const payment = await paymentProvider.createFundingPayment({
      orderId: "ord_test",
      amountKobo: 100_000,
      currency: "NGN",
    });

    expect(payment.reference).toMatch(/^pay_[0-9a-f-]{36}$/);
    expect(payment.reference).toBe(payment.id);
    expect(payment.orderId).toBe("ord_test");
    expect(payment.amountKobo).toBe(100_000);
    expect(payment.currency).toBe("NGN");
    expect(payment.status).toBe("pending");
    expect(payment.type).toBe("funding");
  });

  it("has release stubs that are not implemented until Block 6", async () => {
    await expect(
      paymentProvider.releaseFunds({
        paymentId: "pay_1",
        orderId: "ord_test",
        amountKobo: 100_000,
      }),
    ).rejects.toThrow("Block 6");
  });

  it("has refund stubs that are not implemented until Block 7", async () => {
    await expect(
      paymentProvider.refund({
        paymentId: "pay_1",
        orderId: "ord_test",
        amountKobo: 100_000,
        reason: "Test refund",
      }),
    ).rejects.toThrow("Block 7");
  });
});
