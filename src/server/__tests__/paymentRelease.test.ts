import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PaymentEvent } from "@/types";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-release-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as receivePaymentEvent } from "@/app/api/payments/events/route";
import { paymentProvider } from "@/server/payments";
import { summarizeLedgerEntries } from "@/server/payments/ledger";
import { createSimulatedReleaseEvent } from "@/server/payments/simulatedProvider";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";

function sign(rawBody: string, secret = TEST_SECRET): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

function signedRequest(event: PaymentEvent, secret = TEST_SECRET): Request {
  const rawBody = JSON.stringify(event);

  return new Request("http://test/api/payments/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-payment-signature": sign(rawBody, secret),
    },
    body: rawBody,
  });
}

async function releasedEntriesFor(orderId: string, milestoneId: string) {
  return (await demoStore.getLedgerEntries()).filter(
      (entry) =>
        entry.orderId === orderId &&
        entry.milestoneId === milestoneId &&
        entry.type === "released",
    );
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.unstubAllEnvs();
});

describe("simulated release through the payment boundary", () => {
  it("releases one milestone, writes one ledger entry and derives held", async () => {
    const result = await paymentProvider.releaseFunds({
      orderId: "ord_1003",
      milestoneId: "ms_1003_2",
      amountKobo: 6_000_000,
    });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.duplicate).toBe(false);
      expect(result.payment.type).toBe("milestone_release");
      expect(result.payment.status).toBe("succeeded");
      expect(result.payment.amountKobo).toBe(6_000_000);
    }

    const entries = await releasedEntriesFor("ord_1003", "ms_1003_2");

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      type: "released",
      amountKobo: 6_000_000,
      idempotencyKey: "release:ord_1003:ms_1003_2",
    });

    const orderEntries = (await demoStore.getLedgerEntries()).filter(
      (entry) => entry.orderId === "ord_1003",
    );

    expect(summarizeLedgerEntries(orderEntries).heldKobo).toBe(0);
    expect((await demoStore.getOrder("ord_1003"))?.status).toBe("in_progress");
  });

  it("ignores a duplicate release without writing a second entry", async () => {
    const first = await paymentProvider.releaseFunds({
      orderId: "ord_1003",
      milestoneId: "ms_1003_2",
      amountKobo: 6_000_000,
    });
    const second = await paymentProvider.releaseFunds({
      orderId: "ord_1003",
      milestoneId: "ms_1003_2",
      amountKobo: 6_000_000,
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    if (second.ok) {
      expect(second.duplicate).toBe(true);
    }

    expect(await releasedEntriesFor("ord_1003", "ms_1003_2")).toHaveLength(1);
    expect(
      (await demoStore.getPayments()).filter(
          (payment) =>
            payment.orderId === "ord_1003" &&
            payment.milestoneId === "ms_1003_2" &&
            payment.type === "milestone_release",
        ),
    ).toHaveLength(1);
  });

  it("rejects a release above the held balance", async () => {
    const result = await paymentProvider.releaseFunds({
      orderId: "ord_1003",
      amountKobo: 6_000_001,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("RELEASE_EXCEEDS_HELD");
    }
  });

  it("rejects a release before any funding", async () => {
    const result = await paymentProvider.releaseFunds({
      orderId: "ord_1002",
      milestoneId: "ms_1002_1",
      amountKobo: 3_000_000,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("RELEASE_NOT_FUNDED");
    }
  });

  it("rejects a forged release event", async () => {
    const payment = await demoStore.getPaymentByReference(
      "pay_seed_1003_ms_1003_1",
    );

    expect(payment).not.toBeNull();

    const event: PaymentEvent = {
      eventId: "evt_forged_release",
      paymentReference: payment?.reference ?? "pay_missing",
      type: "release.succeeded",
      amountKobo: payment?.amountKobo ?? 3_500_000,
      currency: "NGN",
      timestamp: new Date().toISOString(),
    };

    const response = await receivePaymentEvent(
      signedRequest(event, "wrong-secret"),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      code: "INVALID_SIGNATURE",
    });
    expect(await releasedEntriesFor("ord_1003", "ms_1003_1")).toHaveLength(1);
  });

  it("does not append twice when a second signed release event is delivered", async () => {
    const release = await paymentProvider.releaseFunds({
      orderId: "ord_1003",
      milestoneId: "ms_1003_2",
      amountKobo: 6_000_000,
    });

    expect(release.ok).toBe(true);

    const payment = await demoStore.getPaymentByReference(
      "pay_release_ord_1003_ms_1003_2",
    );

    expect(payment).not.toBeNull();

    if (!payment) {
      return;
    }

    const { rawBody, signature } = createSimulatedReleaseEvent(payment);
    const response = await receivePaymentEvent(
      new Request("http://test/api/payments/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-payment-signature": signature,
        },
        body: rawBody,
      }),
    );

    expect(response.status).toBe(200);
    expect(await releasedEntriesFor("ord_1003", "ms_1003_2")).toHaveLength(1);
  });
});
