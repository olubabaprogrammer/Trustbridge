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
import { createDemoStore, type DemoStore } from "../store";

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

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-store-"));
    filePath = path.join(tempDir, "db.json");
    store = createDemoStore(filePath);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("seeds users, orders and audit logs", () => {
    expect(store.getUsers()).toHaveLength(5);
    expect(store.getOrders()).toHaveLength(6);
    expect(store.getOrder("ord_1001")?.auditLog?.length).toBeGreaterThan(0);
    expect(fs.existsSync(filePath)).toBe(true);
  });

  it("does not expose internal objects to callers", () => {
    const firstOrder = store.getOrders()[0];
    firstOrder.title = "Mutated outside the store";

    expect(store.getOrder(firstOrder.id)?.title).not.toBe(
      "Mutated outside the store",
    );
  });

  it("creates a draft order and persists it", () => {
    const order = buildDraftOrder(
      validatedAgreement(),
      seller,
      store.getOrders(),
      NOW,
    );

    expect(order.id).toBe("ord_1007");
    expect(order.reference).toBe("TB-2026-1007");
    expect(order.status).toBe("draft");
    expect(order.agreement?.milestones[0]?.id).toBe("ms_1007_1");
    expect(order.auditLog?.[0]?.action).toBe("order.created");

    store.createOrder(order);

    expect(store.getOrder(order.id)?.title).toBe("Test agreement");
    expect(createDemoStore(filePath).getOrder(order.id)?.reference).toBe(
      "TB-2026-1007",
    );
  });

  it("saves an edited draft and persists the changes", () => {
    const order = makeOrder({
      id: "ord_1007",
      reference: "TB-2026-1007",
      status: "draft",
    });
    store.createOrder(order);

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

    store.updateOrder(updated);

    const saved = createDemoStore(filePath).getOrder(order.id);

    expect(saved?.title).toBe("Edited title");
    expect(saved?.buyerId).toBe("usr_buyer_david");
    expect(saved?.quantity).toBe(2);
    expect(saved?.agreement?.id).toBe(order.agreement?.id);
    expect(saved?.agreement?.milestones).toHaveLength(1);
    expect(saved?.agreement?.milestones[0]?.title).toBe("New milestone");
  });

  it("saves a transitioned order with its audit entry", () => {
    const order = makeOrder({
      id: "ord_1008",
      reference: "TB-2026-1008",
      status: "draft",
    });
    store.createOrder(order);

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

    store.updateOrder(result.order);

    const saved = createDemoStore(filePath).getOrder(order.id);

    expect(saved?.status).toBe("awaiting_acceptance");
    expect(saved?.auditLog).toHaveLength(1);
    expect(saved?.auditLog?.[0]?.action).toBe("agreement.sent");
    expect(saved?.auditLog?.[0]?.event).toBe("send_agreement");
  });

  it("appends ledger entries, persists them and ignores duplicate keys", () => {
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

    const first = store.appendLedgerEntry(entry);
    const second = store.appendLedgerEntry({
      ...entry,
      id: "led_test_duplicate",
    });

    expect(first.appended).toBe(true);
    expect(second.appended).toBe(false);
    expect(second.entry.id).toBe("led_test_1");
    expect(store.getLedgerEntries()).toHaveLength(11);
    expect(
      createDemoStore(filePath).getLedgerEntries().filter(
        (item) => item.idempotencyKey === entry.idempotencyKey,
      ),
    ).toHaveLength(1);
  });

  it("does not expose mutable ledger state to callers", () => {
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

    store.appendLedgerEntry(entry);

    const returned = store.getLedgerEntries();
    returned[0].amountKobo = 1;

    expect(store.getLedgerEntries()[0].amountKobo).not.toBe(1);
  });

  it("creates and reads milestone evidence", () => {
    store.createEvidence({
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

    expect(store.getEvidenceByOrderId("ord_1001")).toHaveLength(1);
    expect(store.getEvidenceByMilestoneId("ms_1001_1")).toHaveLength(1);
    expect(store.getEvidenceByOrderId("ord_1002")).toHaveLength(0);
  });

  it("resets back to the original mock data", () => {
    store.createOrder(
      makeOrder({ id: "ord_1009", reference: "TB-2026-1009" }),
    );
    expect(store.getOrders()).toHaveLength(7);

    store.reset();

    expect(store.getOrders()).toHaveLength(6);
    expect(store.getOrder("ord_1009")).toBeNull();
    expect(createDemoStore(filePath).getOrders()).toHaveLength(6);
  });

  it("reseeds a file with a stale version", () => {
    fs.writeFileSync(
      filePath,
      JSON.stringify({ version: 0, users: [], orders: [] }),
      "utf8",
    );

    const reloaded = createDemoStore(filePath);

    expect(reloaded.getUsers()).toHaveLength(5);
    expect(reloaded.getOrders()).toHaveLength(6);
  });

  it("reseeds a version 3 file that predates the ledger", () => {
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

    const reloaded = createDemoStore(filePath);

    expect(reloaded.getUsers()).toHaveLength(5);
    expect(reloaded.getLedgerEntries()).toHaveLength(10);
  });

  it("reseeds a malformed file", () => {
    fs.writeFileSync(filePath, "{not valid json", "utf8");

    const reloaded = createDemoStore(filePath);

    expect(reloaded.getOrders()).toHaveLength(6);
  });
});
