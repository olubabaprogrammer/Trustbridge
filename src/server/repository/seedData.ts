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
    version: 7,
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
