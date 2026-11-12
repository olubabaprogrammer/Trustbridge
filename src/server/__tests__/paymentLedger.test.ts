import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { closeAllDemoStores, createDemoStore, type DemoStore } from "@/server/store";
import type {
  PaymentLedgerEntry,
  PaymentRecord,
} from "@/types";
import {
  createPaymentLedger,
  summarizeLedgerEntries,
  validateLedgerEntry,
} from "../payments/ledger";

const tempDirs: string[] = [];

afterEach(async () => {
  await closeAllDemoStores();

  for (const tempDir of tempDirs.splice(0)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

function makePayment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: "pay_ledger_1",
    orderId: "ord_ledger",
    milestoneId: null,
    type: "funding",
    amountKobo: 100_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_ledger_ref_1",
    eventId: "evt_ledger_1",
    simulated: true,
    createdAt: "2026-11-08T10:00:00.000Z",
    ...overrides,
  };
}

function makeEntry(
  overrides: Partial<PaymentLedgerEntry> = {},
): PaymentLedgerEntry {
  return {
    id: "led_1",
    paymentReference: "pay_ledger_ref_1",
    orderId: "ord_ledger",
    milestoneId: null,
    type: "funded",
    amountKobo: 100_000,
    idempotencyKey: "funding:pay_ledger_ref_1",
    createdAt: "2026-11-08T10:00:00.000Z",
    ...overrides,
  };
}

describe("ledger balances", () => {
  it("derives held from funded minus released and refunded", async () => {
    const summary = summarizeLedgerEntries([
      makeEntry({ type: "funded", amountKobo: 100_000 }),
      makeEntry({
        id: "led_2",
        type: "released",
        amountKobo: 40_000,
        idempotencyKey: "release:ord_ledger:ms_1",
      }),
      makeEntry({
        id: "led_3",
        type: "refunded",
        amountKobo: 10_000,
        idempotencyKey: "refund:ord_ledger:ms_2",
      }),
    ]);

    expect(summary).toEqual({
      fundedKobo: 100_000,
      releasedKobo: 40_000,
      refundedKobo: 10_000,
      heldKobo: 50_000,
    });
  });
});

describe("ledger entry rules", () => {
  it.each([0, -1, 1.5, Number.NaN])(
    "rejects a non-positive or fractional amount: %s",
    (amountKobo) => {
      const result = validateLedgerEntry({
        entry: makeEntry({ amountKobo }),
        payment: makePayment({ amountKobo }),
        existingEntries: [],
      });

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.code).toBe("LEDGER_INVALID_AMOUNT");
      }
    },
  );

  function expectPaymentMismatch(payment: PaymentRecord) {
    const result = validateLedgerEntry({
      entry: makeEntry(),
      payment,
      existingEntries: [],
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("LEDGER_PAYMENT_MISMATCH");
    }
  }

  it("rejects a ledger entry for a different order", async () => {
    expectPaymentMismatch(makePayment({ orderId: "ord_other" }));
  });

  it("rejects a ledger entry for a different payment reference", async () => {
    expectPaymentMismatch(makePayment({ reference: "pay_other_ref" }));
  });

  it("rejects a ledger entry for a different amount", async () => {
    expectPaymentMismatch(makePayment({ amountKobo: 99_999 }));
  });

  it("rejects a payment record that has not succeeded", async () => {
    const result = validateLedgerEntry({
      entry: makeEntry(),
      payment: makePayment({ status: "pending" }),
      existingEntries: [],
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("LEDGER_PAYMENT_NOT_SUCCEEDED");
    }
  });

  it("rejects a release above the funded amount", async () => {
    const funded = makeEntry({ type: "funded", amountKobo: 100_000 });
    const release = makeEntry({
      id: "led_2",
      paymentReference: "pay_release_ref",
      type: "released",
      milestoneId: "ms_1",
      amountKobo: 100_001,
      idempotencyKey: "release:ord_ledger:ms_1",
    });
    const releasePayment = makePayment({
      id: "pay_release",
      type: "milestone_release",
      milestoneId: "ms_1",
      amountKobo: 100_001,
      reference: "pay_release_ref",
    });

    const result = validateLedgerEntry({
      entry: release,
      payment: releasePayment,
      existingEntries: [funded],
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("LEDGER_EXCEEDS_FUNDED");
    }
  });

  it("rejects a release before any funding", async () => {
    const release = makeEntry({
      type: "released",
      idempotencyKey: "release:ord_ledger:ms_1",
    });
    const releasePayment = makePayment({
      type: "milestone_release",
      milestoneId: null,
    });

    const result = validateLedgerEntry({
      entry: release,
      payment: releasePayment,
      existingEntries: [],
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("LEDGER_EXCEEDS_FUNDED");
    }
  });

  it("derives held for a newly funded order, not only seeded orders", async () => {
    const store = createTempStore();
    const ledger = createPaymentLedger(store);
    const payment = makePayment({ orderId: "ord_new" });
    const result = await ledger.record({
      entry: makeEntry({ orderId: "ord_new" }),
      payment,
    });

    expect(result.ok).toBe(true);
    expect(await ledger.getSummary("ord_new")).toEqual({
      fundedKobo: 100_000,
      releasedKobo: 0,
      refundedKobo: 0,
      heldKobo: 100_000,
    });
  });

  it("treats the same idempotency key twice as a no-op", async () => {
    const store = createTempStore();
    const ledger = createPaymentLedger(store);
    const entry = makeEntry();
    const payment = makePayment();

    const first = await ledger.record({ entry, payment });
    const second = await ledger.record({ entry, payment });

    expect(first).toMatchObject({ ok: true, appended: true });
    expect(second).toMatchObject({ ok: true, appended: false });
    expect(await ledger.getEntries("ord_ledger")).toHaveLength(1);
  });

  it("rejects the same idempotency key with different contents", async () => {
    const store = createTempStore();
    const ledger = createPaymentLedger(store);
    const entry = makeEntry();

    await ledger.record({ entry, payment: makePayment() });

    const conflicting = makeEntry({ amountKobo: 50_000 });
    const result = await ledger.record({
      entry: conflicting,
      payment: makePayment({ amountKobo: 50_000 }),
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("LEDGER_IDEMPOTENCY_CONFLICT");
    }
    expect(await ledger.getEntries("ord_ledger")).toHaveLength(1);
  });
});

describe("seeded demo orders", () => {
  let tempDir: string;
  let store: DemoStore;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-ledger-"));
    store = createDemoStore(
      path.join(tempDir, "db.json"),
      "2026-11-06T12:00:00.000Z",
    );
  });

  afterEach(async () => {
    await closeAllDemoStores();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it.each([
    "ord_hist_0901",
    "ord_hist_0902",
    "ord_hist_0903",
    "ord_hist_0904",
    "ord_hist_0905",
    "ord_hist_0906",
  ])("keeps %s fully consistent and auditable", async (orderId) => {
    const order = await store.getOrder(orderId);
    const audit = order?.auditLog ?? [];
    const sellerDelivery = audit.find(
      (entry) =>
        entry.event === "mark_delivered" &&
        entry.actorId === order?.sellerId,
    );
    const entries = (await store.getLedgerEntries()).filter(
      (entry) => entry.orderId === orderId,
    );
    const summary = summarizeLedgerEntries(entries);

    expect(order?.status).toBe("completed");
    expect(audit.map((entry) => entry.action)).toEqual([
      "order.created",
      "agreement.sent",
      "agreement.accepted",
      "payment.funded",
      "milestone.submitted",
      "milestone.approved",
      "delivery.marked",
      "delivery.confirmed",
    ]);
    expect(sellerDelivery).toBeDefined();
    expect(summary.heldKobo).toBe(0);
    expect(summary.fundedKobo).toBe(order?.totalAmountKobo);
    expect(summary.releasedKobo).toBe(order?.totalAmountKobo);
    expect(summary.refundedKobo).toBe(0);
  });

  it.each([
    "ord_1003",
    "ord_1004",
    "ord_1005",
    "ord_hist_0901",
    "ord_hist_0902",
    "ord_hist_0903",
    "ord_hist_0904",
    "ord_hist_0905",
    "ord_hist_0906",
  ])(
    "keeps %s ledger, payments and approved milestones consistent",
    async (orderId) => {
      const order = await store.getOrder(orderId);
      const payments = (await store.getPayments()).filter(
        (payment) => payment.orderId === orderId,
      );
      const entries = (await store.getLedgerEntries()).filter(
        (entry) => entry.orderId === orderId,
      );
      const summary = summarizeLedgerEntries(entries);

      expect(order).not.toBeNull();
      expect(entries.length).toBeGreaterThan(0);
      expect(summary.heldKobo).toBeGreaterThanOrEqual(0);

      for (const entry of entries) {
        const payment = payments.find(
          (item) => item.reference === entry.paymentReference,
        );

        expect(payment).toBeDefined();
        expect(payment?.orderId).toBe(entry.orderId);
        expect(payment?.reference).toBe(entry.paymentReference);
        expect(payment?.amountKobo).toBe(entry.amountKobo);
        expect(payment?.milestoneId).toBe(entry.milestoneId);
      }

      const fundedFromPayments = payments
        .filter(
          (payment) =>
            payment.type === "funding" && payment.status === "succeeded",
        )
        .reduce((total, payment) => total + payment.amountKobo, 0);
      const releasedFromPayments = payments
        .filter(
          (payment) =>
            payment.type === "milestone_release" &&
            payment.status === "succeeded",
        )
        .reduce((total, payment) => total + payment.amountKobo, 0);
      const releasedFromLedger = entries
        .filter((entry) => entry.type === "released")
        .reduce((total, entry) => total + entry.amountKobo, 0);
      const approvedMilestoneTotal =
        order?.agreement?.milestones
          .filter((milestone) => milestone.status === "approved")
          .reduce((total, milestone) => total + milestone.amountKobo, 0) ?? 0;

      expect(summary.fundedKobo).toBe(fundedFromPayments);
      expect(summary.releasedKobo).toBe(releasedFromPayments);
      expect(releasedFromLedger).toBe(releasedFromPayments);
      expect(releasedFromLedger).toBe(approvedMilestoneTotal);
      expect(summary.refundedKobo).toBe(0);
    },
  );
});

function createTempStore(): DemoStore {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-ledger-"));
  tempDirs.push(tempDir);

  return createDemoStore(
      path.join(tempDir, "db.json"),
      "2026-11-06T12:00:00.000Z",
    );
}
