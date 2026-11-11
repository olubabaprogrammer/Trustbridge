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
import { users as seedUsers } from "@/data/users";
import { verifications as seedVerifications } from "@/data/verifications";
import { deriveSellerTrustEvents } from "@/server/sellerTrust";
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

