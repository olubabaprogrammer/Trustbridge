import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { ValidatedOrderAgreement } from "../../domain/orderAgreement";
import { transition } from "../../domain/orderStateMachine";
import {
  makeOrder,
  NOW,
  sellerActor,
} from "../../domain/__tests__/fixtures";
import type { PaymentLedgerEntry, User } from "../../types";
import { applyAgreementEdit, buildDraftOrder } from "../orderDrafts";
import { closeAllDemoStores, createDemoStore, type DemoStore } from "../store";

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  createdAt: NOW,
};

function validatedAgreement(
  overrides: Partial<ValidatedOrderAgreement> = {},
): ValidatedOrderAgreement {
  return {
    buyerId: "usr_buyer_chiamaka",
    title: "Test agreement",
    description: "Test description",
    quantity: 1,
    totalAmountKobo: 100_000,
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    acceptanceCriteria: "Everything fits.",
    cancellationTerms: "Cancel before funding.",
    refundTerms: "Unapproved milestones are refunded.",
    milestones: [
      {
        title: "Milestone 1",
        amountKobo: 100_000,
        dueDate: "2026-12-20T23:59:59.999Z",
      },
    ],
    ...overrides,
  };
}

describe("demo store", () => {
  let tempDir: string;
  let filePath: string;
  let store: DemoStore;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-store-"));
    filePath = path.join(tempDir, "db.json");
    store = createDemoStore(filePath, "2026-11-06T12:00:00.000Z");
  });

  afterEach(async () => {
    await closeAllDemoStores();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("seeds users, businesses, verifications, orders and audit logs", async () => {
    expect(await store.getUsers()).toHaveLength(6);
    expect(await store.getBusinesses()).toHaveLength(3);
    expect(await store.getVerifications()).toHaveLength(3);
    expect(await store.getOrders()).toHaveLength(12);
    expect((await store.getOrder("ord_1001"))?.auditLog?.length).toBeGreaterThan(0);
    expect(fs.existsSync(filePath)).toBe(true);
  });

  it("seeds the third seller with no orders or trust events", async () => {
    expect(
      (await store.getOrders()).filter((order) => order.sellerId === "usr_seller_ngozi"),
    ).toHaveLength(0);
    expect(
      await store.getSellerTrustEventsBySellerId("usr_seller_ngozi"),
    ).toHaveLength(0);
    expect((await store.getBusiness("biz_ngozi"))?.ownerId).toBe("usr_seller_ngozi");
  });

  it("shifts every seeded date by the injected seed now", async () => {
    const laterSeedNow = "2027-01-06T12:00:00.000Z";
    const laterFile = path.join(tempDir, "db-later.json");
    const later = createDemoStore(laterFile, laterSeedNow);
    const baseOrder = await store.getOrder("ord_hist_0901");
    const laterOrder = await later.getOrder("ord_hist_0901");
    const delta =
      new Date(laterSeedNow).getTime() -
      new Date("2026-11-06T12:00:00.000Z").getTime();

    expect(baseOrder).not.toBeNull();
    expect(laterOrder).not.toBeNull();
    expect(
      new Date(laterOrder?.createdAt ?? 0).getTime() -
        new Date(baseOrder?.createdAt ?? 0).getTime(),
    ).toBe(delta);
    expect(
      new Date(laterOrder?.agreement?.deliveryDeadline ?? 0).getTime() -
        new Date(baseOrder?.agreement?.deliveryDeadline ?? 0).getTime(),
    ).toBe(delta);
    expect(
      new Date(
        (await later.getVerificationByBusinessId("biz_amara"))?.checks[0]
          ?.checkedAt ?? 0,
      ).getTime() - new Date("2026-05-06T10:00:00.000Z").getTime(),
    ).toBe(new Date(laterSeedNow).getTime() - new Date("2026-11-06T12:00:00.000Z").getTime());
  });

  it("stores verifications keyed by business id", async () => {
    const verification = await store.getVerificationByBusinessId("biz_ngozi");

    expect(verification?.checks).toHaveLength(3);
    expect(
      verification?.checks.filter((check) => check.status === "demo_verified"),
    ).toHaveLength(1);
    expect(await store.getVerificationByBusinessId("biz_missing")).toBeNull();
  });

  it("appends trust events and ignores duplicate source keys", async () => {
    const event = {
      id: "trust_test_1",
      sellerId: "usr_seller_amara",
      kind: "completed" as const,
      orderId: "ord_test_trust",
      occurredAt: NOW,
      recordedAt: NOW,
      sourceKey: "order:ord_test_trust:completed",
      note: "Recorded for store test coverage.",
      timing: "on_time" as const,
      deadlineDate: "2026-10-01",
      deliveredDate: "2026-09-30",
      completedDate: "2026-10-01",
      orderValueKobo: 7_500_000,
    };

    const first = await store.appendSellerTrustEvent(event);
    const second = await store.appendSellerTrustEvent({
      ...event,
      id: "trust_test_duplicate",
    });

    expect(first.appended).toBe(true);
    expect(second.appended).toBe(false);
    expect(second.event.id).toBe("trust_test_1");
    expect(
      (await store.getSellerTrustEvents()).filter(
        (item) => item.sourceKey === event.sourceKey,
      ),
    ).toHaveLength(1);
    expect(
      (
        await store.getSellerTrustEventsBySellerId("usr_seller_amara")
      ).filter((item) => item.orderId === "ord_test_trust"),
    ).toHaveLength(1);
  });

  it("does not expose internal objects to callers", async () => {
    const firstOrder = (await store.getOrders())[0];
    firstOrder.title = "Mutated outside the store";

    expect((await store.getOrder(firstOrder.id))?.title).not.toBe(
      "Mutated outside the store",
    );
  });

  it("creates a draft order and persists it", async () => {
    const order = buildDraftOrder(
      validatedAgreement(),
      seller,
      await store.getOrders(),
      NOW,
    );

    expect(order.id).toBe("ord_1007");
    expect(order.reference).toBe("TB-2026-1007");
    expect(order.status).toBe("draft");
    expect(order.agreement?.milestones[0]?.id).toBe("ms_1007_1");
    expect(order.auditLog?.[0]?.action).toBe("order.created");

    await store.createOrder(order);

    expect((await store.getOrder(order.id))?.title).toBe("Test agreement");
    expect(
      (await createDemoStore(filePath, "2026-11-06T12:00:00.000Z").getOrder(
        order.id,
      ))?.reference,
    ).toBe("TB-2026-1007");
  });

  it("saves an edited draft and persists the changes", async () => {
    const order = makeOrder({
      id: "ord_1007",
      reference: "TB-2026-1007",
      status: "draft",
    });
    await store.createOrder(order);

    const updated = applyAgreementEdit(
      order,
      validatedAgreement({
        buyerId: "usr_buyer_david",
        title: "Edited title",
        quantity: 2,
        totalAmountKobo: 200_000,
        milestones: [
          {
            title: "New milestone",
            amountKobo: 200_000,
            dueDate: "2026-12-20T23:59:59.999Z",
          },
        ],
      }),
      NOW,
    );

    await store.updateOrder(updated, order.version);

    const saved = await createDemoStore(
      filePath,
      "2026-11-06T12:00:00.000Z",
    ).getOrder(order.id);

    expect(saved?.title).toBe("Edited title");
    expect(saved?.buyerId).toBe("usr_buyer_david");
    expect(saved?.quantity).toBe(2);
    expect(saved?.agreement?.id).toBe(order.agreement?.id);
    expect(saved?.agreement?.milestones).toHaveLength(1);
    expect(saved?.agreement?.milestones[0]?.title).toBe("New milestone");
  });

  it("saves a transitioned order with its audit entry", async () => {
    const order = makeOrder({
      id: "ord_1008",
      reference: "TB-2026-1008",
      status: "draft",
    });
    await store.createOrder(order);

    const result = transition(
      order,
      { type: "send_agreement" },
      sellerActor,
      NOW,
    );

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    await store.updateOrder(result.order, order.version);

    const saved = await createDemoStore(
      filePath,
      "2026-11-06T12:00:00.000Z",
    ).getOrder(order.id);

    expect(saved?.status).toBe("awaiting_acceptance");
    expect(saved?.auditLog).toHaveLength(1);
    expect(saved?.auditLog?.[0]?.action).toBe("agreement.sent");
    expect(saved?.auditLog?.[0]?.event).toBe("send_agreement");
  });

  it("appends ledger entries, persists them and ignores duplicate keys", async () => {
    const entry: PaymentLedgerEntry = {
      id: "led_test_1",
      paymentReference: "pay_test_1",
      orderId: "ord_1001",
      milestoneId: null,
      type: "funded",
      amountKobo: 100_000,
      idempotencyKey: "funding:pay_test_1",
      createdAt: NOW,
    };

    const first = await store.appendLedgerEntry(entry);
    const second = await store.appendLedgerEntry({
      ...entry,
      id: "led_test_duplicate",
    });

    expect(first.appended).toBe(true);
    expect(second.appended).toBe(false);
    expect(second.entry.id).toBe("led_test_1");
    expect(await store.getLedgerEntries()).toHaveLength(23);
    expect(
      (
        await createDemoStore(
          filePath,
          "2026-11-06T12:00:00.000Z",
        ).getLedgerEntries()
      ).filter((item) => item.idempotencyKey === entry.idempotencyKey),
    ).toHaveLength(1);
  });

  it("does not expose mutable ledger state to callers", async () => {
    const entry: PaymentLedgerEntry = {
      id: "led_test_2",
      paymentReference: "pay_test_2",
      orderId: "ord_1001",
      milestoneId: null,
      type: "funded",
      amountKobo: 100_000,
      idempotencyKey: "funding:pay_test_2",
      createdAt: NOW,
    };

    await store.appendLedgerEntry(entry);

    const returned = await store.getLedgerEntries();
    returned[0].amountKobo = 1;

    expect((await store.getLedgerEntries())[0].amountKobo).not.toBe(1);
  });

  it("creates and reads milestone evidence", async () => {
    await store.createEvidence({
      id: "evi_1001_1_1",
      orderId: "ord_1001",
      milestoneId: "ms_1001_1",
      submittedBy: "usr_seller_amara",
      type: "note",
      title: "Sewing",
      description: "Fabric pieces delivered.",
      url: null,
      createdAt: NOW,
    });

    expect(await store.getEvidenceByOrderId("ord_1001")).toHaveLength(1);
    expect(await store.getEvidenceByMilestoneId("ms_1001_1")).toHaveLength(1);
    expect(await store.getEvidenceByOrderId("ord_1002")).toHaveLength(0);
  });

  it("resets back to the original mock data", async () => {
    await store.createOrder(
      makeOrder({ id: "ord_1009", reference: "TB-2026-1009" }),
    );
    expect(await store.getOrders()).toHaveLength(13);

    await store.reset("2026-11-06T12:00:00.000Z");

    expect(await store.getOrders()).toHaveLength(12);
    expect(await store.getOrder("ord_1009")).toBeNull();
    expect(
      await createDemoStore(
        filePath,
        "2026-11-06T12:00:00.000Z",
      ).getOrders(),
    ).toHaveLength(12);
  });

  it("reseeds a file with a stale version", async () => {
    fs.writeFileSync(
      filePath,
      JSON.stringify({ version: 0, users: [], orders: [] }),
      "utf8",
    );

    const reloaded = createDemoStore(filePath, "2026-11-06T12:00:00.000Z");

    expect(await reloaded.getUsers()).toHaveLength(6);
    expect(await reloaded.getOrders()).toHaveLength(12);
  });

  it("reseeds a version 3 file that predates the ledger", async () => {
    fs.writeFileSync(
      filePath,
      JSON.stringify({
        version: 3,
        users: [],
        orders: [],
        payments: [],
        evidence: [],
      }),
      "utf8",
    );

    const reloaded = createDemoStore(filePath, "2026-11-06T12:00:00.000Z");

    expect(await reloaded.getUsers()).toHaveLength(6);
    expect(await reloaded.getLedgerEntries()).toHaveLength(22);
  });

  it("reseeds a malformed file", async () => {
    fs.writeFileSync(filePath, "{not valid json", "utf8");

    const reloaded = createDemoStore(filePath, "2026-11-06T12:00:00.000Z");

    expect(await reloaded.getOrders()).toHaveLength(12);
  });
});
