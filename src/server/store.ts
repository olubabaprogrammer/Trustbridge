import fs from "node:fs";
import path from "node:path";

import { auditLogsByOrderId } from "@/data/auditLogs";
import { businesses as seedBusinesses } from "@/data/businesses";
import { disputes as seedDisputes } from "@/data/disputes";
import { historicalOrders } from "@/data/historicalOrders";
import { orders as seedOrders } from "@/data/orders";
import {
  paymentLedger as seedPaymentLedger,
  payments as seedPayments,
} from "@/data/payments";
import {
  shiftDispute,
  shiftLedgerEntry,
  shiftOrder,
  shiftPayment,
  shiftUser,
  shiftVerification,
} from "@/data/seedShift";
import {
  deriveSellerTrustEvents,
  reconcileSellerTrustEvents,
} from "@/server/sellerTrust";
import { users as seedUsers } from "@/data/users";
import { verifications as seedVerifications } from "@/data/verifications";
import type { DisputeDecisionAttempt } from "@/server/repository/types";
import type {
  Business,
  Dispute,
  EvidenceItem,
  Order,
  PaymentLedgerEntry,
  PaymentRecord,
  SellerTrustEvent,
  SellerVerification,
  User,
} from "@/types";

// MOVE TO BACKEND (replaced by the database in Block 9): this in-memory store
// with JSON persistence is a temporary stand-in for Prisma + SQLite.

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");
const STORE_VERSION = 7;

export type DemoStoreData = {
  version: number;
  users: User[];
  businesses: Business[];
  orders: Order[];
  payments: PaymentRecord[];
  ledger: PaymentLedgerEntry[];
  evidence: EvidenceItem[];
  disputes: Dispute[];
  decisionAttempts: DisputeDecisionAttempt[];
  verifications: SellerVerification[];
  performanceEvents: SellerTrustEvent[];
};

export type DemoStore = {
  getUsers: () => User[];
  getBusinesses: () => Business[];
  getBusiness: (id: string) => Business | null;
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
  getSellerTrustEvents: () => SellerTrustEvent[];
  getSellerTrustEventsBySellerId: (sellerId: string) => SellerTrustEvent[];
  appendSellerTrustEvent: (event: SellerTrustEvent) => {
    event: SellerTrustEvent;
    appended: boolean;
  };
  getVerifications: () => SellerVerification[];
  getVerificationByBusinessId: (businessId: string) => SellerVerification | null;
  reset: (seedNow: string) => void;
  getFilePath: () => string;
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function buildSeedData(seedNow: string): DemoStoreData {
  const orders = [
    ...seedOrders.map((order) => ({
      ...clone(order),
      auditLog: clone(auditLogsByOrderId[order.id] ?? []),
    })),
    ...clone(historicalOrders),
  ].map((order) => shiftOrder(order, seedNow));
  const disputes = seedDisputes.map((dispute) =>
    shiftDispute(clone(dispute), seedNow),
  );

  return {
    version: STORE_VERSION,
    users: seedUsers.map((user) => shiftUser(clone(user), seedNow)),
    businesses: clone(seedBusinesses),
    orders,
    payments: seedPayments.map((payment) =>
      shiftPayment(clone(payment), seedNow),
    ),
    ledger: seedPaymentLedger.map((entry) =>
      shiftLedgerEntry(clone(entry), seedNow),
    ),
    evidence: [],
    disputes,
    decisionAttempts: [],
    verifications: seedVerifications.map((verification) =>
      shiftVerification(clone(verification), seedNow),
    ),
    performanceEvents: deriveSellerTrustEvents(orders, disputes, seedNow),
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
    Array.isArray(data.businesses) &&
    Array.isArray(data.orders) &&
    Array.isArray(data.payments) &&
    Array.isArray(data.ledger) &&
    Array.isArray(data.evidence) &&
    Array.isArray(data.disputes) &&
    Array.isArray(data.decisionAttempts) &&
    Array.isArray(data.verifications) &&
    Array.isArray(data.performanceEvents)
  );
}

export function writeStoreData(filePath: string, data: DemoStoreData): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export function readStoreData(filePath: string, seedNow: string): DemoStoreData {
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

  const seed = buildSeedData(seedNow);
  writeStoreData(filePath, seed);

  return seed;
}

export function createDemoStore(
  filePath: string,
  seedNow: string,
): DemoStore {
  let data = readStoreData(filePath, seedNow);

  function persist(): void {
    writeStoreData(filePath, data);
  }

  const store: DemoStore = {
    getUsers: () => clone(data.users),
    getBusinesses: () => clone(data.businesses),
    getBusiness: (id) => {
      const business = data.businesses.find((item) => item.id === id);

      return business ? clone(business) : null;
    },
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
    getSellerTrustEvents: () => clone(data.performanceEvents),
    getSellerTrustEventsBySellerId: (sellerId) =>
      clone(
        data.performanceEvents
          .filter((item) => item.sellerId === sellerId)
          .sort((a, b) =>
            a.occurredAt.localeCompare(b.occurredAt),
          ),
      ),
    appendSellerTrustEvent: (event) => {
      const existing = data.performanceEvents.find(
        (item) => item.sourceKey === event.sourceKey,
      );

      if (existing) {
        return { event: clone(existing), appended: false };
      }

      data.performanceEvents.push(clone(event));
      persist();

      return { event: clone(event), appended: true };
    },
    getVerifications: () => clone(data.verifications),
    getVerificationByBusinessId: (businessId) => {
      const verification = data.verifications.find(
        (item) => item.businessId === businessId,
      );

      return verification ? clone(verification) : null;
    },
    reset: (nextSeedNow) => {
      data = buildSeedData(nextSeedNow);
      persist();
    },
    getFilePath: () => filePath,
  };

  reconcileSellerTrustEvents(store, new Date().toISOString());

  return store;
}

const globalForStore = globalThis as typeof globalThis & {
  __trustbridgeDemoStore?: DemoStore;
};

export const demoStore: DemoStore =
  globalForStore.__trustbridgeDemoStore ??
  createDemoStore(DATA_FILE, new Date().toISOString());

if (process.env.NODE_ENV !== "production") {
  globalForStore.__trustbridgeDemoStore = demoStore;
}
