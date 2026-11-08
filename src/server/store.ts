import fs from "node:fs";
import path from "node:path";

import { auditLogsByOrderId } from "@/data/auditLogs";
import { disputes as seedDisputes } from "@/data/disputes";
import { orders as seedOrders } from "@/data/orders";
import {
  paymentLedger as seedPaymentLedger,
  payments as seedPayments,
} from "@/data/payments";
import { users as seedUsers } from "@/data/users";
import type {
  Dispute,
  EvidenceItem,
  Order,
  PaymentLedgerEntry,
  PaymentRecord,
  User,
} from "@/types";

// MOVE TO BACKEND (replaced by the database in Block 9): this in-memory store
// with JSON persistence is a temporary stand-in for Prisma + SQLite.

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");
const STORE_VERSION = 5;

export type DemoStoreData = {
  version: number;
  users: User[];
  orders: Order[];
  payments: PaymentRecord[];
  ledger: PaymentLedgerEntry[];
  evidence: EvidenceItem[];
  disputes: Dispute[];
};

export type DemoStore = {
  getUsers: () => User[];
  getOrders: () => Order[];
  getOrder: (id: string) => Order | null;
  createOrder: (order: Order) => Order;
  updateOrder: (order: Order) => Order;
  getPayments: () => PaymentRecord[];
  getPaymentByReference: (reference: string) => PaymentRecord | null;
  createPayment: (payment: PaymentRecord) => PaymentRecord;
  updatePayment: (payment: PaymentRecord) => PaymentRecord;
  getLedgerEntries: () => PaymentLedgerEntry[];
  appendLedgerEntry: (entry: PaymentLedgerEntry) => {
    entry: PaymentLedgerEntry;
    appended: boolean;
  };
  getEvidenceByOrderId: (orderId: string) => EvidenceItem[];
  getEvidenceByMilestoneId: (milestoneId: string) => EvidenceItem[];
  createEvidence: (evidence: EvidenceItem) => EvidenceItem;
  getDisputes: () => Dispute[];
  getDispute: (id: string) => Dispute | null;
  getDisputesByOrderId: (orderId: string) => Dispute[];
  createDispute: (dispute: Dispute) => Dispute;
  updateDispute: (dispute: Dispute) => Dispute;
  reset: () => void;
  getFilePath: () => string;
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function buildSeedData(): DemoStoreData {
  return {
    version: STORE_VERSION,
    users: clone(seedUsers),
    orders: seedOrders.map((order) => ({
      ...clone(order),
      auditLog: clone(auditLogsByOrderId[order.id] ?? []),
    })),
    payments: clone(seedPayments),
    ledger: clone(seedPaymentLedger),
    evidence: [],
    disputes: clone(seedDisputes),
  };
}

function isStoreData(value: unknown): value is DemoStoreData {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const data = value as Partial<DemoStoreData>;

  return (
    data.version === STORE_VERSION &&
    Array.isArray(data.users) &&
    Array.isArray(data.orders) &&
    Array.isArray(data.payments) &&
    Array.isArray(data.ledger) &&
    Array.isArray(data.evidence) &&
    Array.isArray(data.disputes)
  );
}

function writeData(filePath: string, data: DemoStoreData): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function readData(filePath: string): DemoStoreData {
  if (fs.existsSync(filePath)) {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));

      if (isStoreData(parsed)) {
        return parsed;
      }
    } catch {
      // A broken demo file is reseeded below.
    }
  }

  const seed = buildSeedData();
  writeData(filePath, seed);

  return seed;
}

export function createDemoStore(filePath: string = DATA_FILE): DemoStore {
  let data = readData(filePath);

  function persist(): void {
    writeData(filePath, data);
  }

  return {
    getUsers: () => clone(data.users),
    getOrders: () => clone(data.orders),
    getOrder: (id) => {
      const order = data.orders.find((item) => item.id === id);

      return order ? clone(order) : null;
    },
    createOrder: (order) => {
      data.orders.push(clone(order));
      persist();

      return clone(order);
    },
    updateOrder: (order) => {
      const index = data.orders.findIndex((item) => item.id === order.id);

      if (index === -1) {
        throw new Error(`Cannot update unknown order "${order.id}".`);
      }

      data.orders[index] = clone(order);
      persist();

      return clone(order);
    },
    getPayments: () => clone(data.payments),
    getPaymentByReference: (reference) => {
      const payment = data.payments.find(
        (item) => item.reference === reference,
      );

      return payment ? clone(payment) : null;
    },
    createPayment: (payment) => {
      data.payments.push(clone(payment));
      persist();

      return clone(payment);
    },
    updatePayment: (payment) => {
      const index = data.payments.findIndex(
        (item) => item.id === payment.id,
      );

      if (index === -1) {
        throw new Error(`Cannot update unknown payment "${payment.id}".`);
      }

      data.payments[index] = clone(payment);
      persist();

      return clone(payment);
    },
    getLedgerEntries: () => clone(data.ledger),
    appendLedgerEntry: (entry) => {
      const existing = data.ledger.find(
        (item) => item.idempotencyKey === entry.idempotencyKey,
      );

      if (existing) {
        return { entry: clone(existing), appended: false };
      }

      data.ledger.push(clone(entry));
      persist();

      return { entry: clone(entry), appended: true };
    },
    getEvidenceByOrderId: (orderId) =>
      clone(
        data.evidence
          .filter((item) => item.orderId === orderId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      ),
    getEvidenceByMilestoneId: (milestoneId) =>
      clone(
        data.evidence
          .filter((item) => item.milestoneId === milestoneId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      ),
    getDisputes: () => clone(data.disputes),
    getDispute: (id) => {
      const dispute = data.disputes.find((item) => item.id === id);

      return dispute ? clone(dispute) : null;
    },
    getDisputesByOrderId: (orderId) =>
      clone(
        data.disputes
          .filter((item) => item.orderId === orderId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      ),
    createDispute: (dispute) => {
      data.disputes.push(clone(dispute));
      persist();

      return clone(dispute);
    },
    updateDispute: (dispute) => {
      const index = data.disputes.findIndex((item) => item.id === dispute.id);

      if (index === -1) {
        throw new Error(`Cannot update unknown dispute "${dispute.id}".`);
      }

      data.disputes[index] = clone(dispute);
      persist();

      return clone(dispute);
    },
    createEvidence: (evidence) => {
      data.evidence.push(clone(evidence));
      persist();

      return clone(evidence);
    },
    reset: () => {
      data = buildSeedData();
      persist();
    },
    getFilePath: () => filePath,
  };
}

const globalForStore = globalThis as typeof globalThis & {
  __trustbridgeDemoStore?: DemoStore;
};

export const demoStore: DemoStore =
  globalForStore.__trustbridgeDemoStore ?? createDemoStore();

if (process.env.NODE_ENV !== "production") {
  globalForStore.__trustbridgeDemoStore = demoStore;
}
