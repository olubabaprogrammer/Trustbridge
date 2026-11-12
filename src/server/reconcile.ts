import type { PaymentType } from "@/types";
import type { ReconcileSnapshot, RepositoryClient } from "@/server/repository/types";
import { summarizeLedgerEntries } from "@/server/payments/ledger";

export type ReconcileViolationCode =
  | "ORDER_OVERDRAWN"
  | "LEDGER_PAYMENT_MISSING"
  | "LEDGER_PAYMENT_MISMATCH"
  | "PAYMENT_LEDGER_MISSING"
  | "ORDER_TRUST_EVENT_MISSING";

export type ReconcileViolation = {
  code: ReconcileViolationCode;
  message: string;
  orderId?: string;
  ledgerEntryId?: string;
  paymentId?: string;
};

const ledgerTypeByPaymentType: Record<PaymentType, string> = {
  funding: "funded",
  milestone_release: "released",
  refund: "refunded",
};

export function reconcileSnapshot(
  snapshot: ReconcileSnapshot,
): ReconcileViolation[] {
  const violations: ReconcileViolation[] = [];
  const paymentsByReference = new Map(
    snapshot.payments.map((payment) => [payment.reference, payment]),
  );

  for (const order of snapshot.orders) {
    const summary = summarizeLedgerEntries(
      snapshot.ledgerEntries.filter((entry) => entry.orderId === order.id),
    );

    if (
      summary.heldKobo < 0 ||
      summary.releasedKobo + summary.refundedKobo > summary.fundedKobo
    ) {
      violations.push({
        code: "ORDER_OVERDRAWN",
        orderId: order.id,
        message: `Order ${order.reference} has released ${summary.releasedKobo} + refunded ${summary.refundedKobo} kobo against funded ${summary.fundedKobo} kobo.`,
      });
    }

    if (order.status === "completed" || order.status === "cancelled") {
      const expectedKind = order.status;
      const hasEvent = snapshot.sellerTrustEvents.some(
        (event) =>
          event.orderId === order.id &&
          (event.kind === expectedKind ||
            (order.status === "cancelled" && event.kind === "dispute")),
      );

      if (!hasEvent) {
        violations.push({
          code: "ORDER_TRUST_EVENT_MISSING",
          orderId: order.id,
          message: `Order ${order.reference} is ${order.status} but has no ${expectedKind} or dispute outcome trust event.`,
        });
      }
    }
  }

  for (const entry of snapshot.ledgerEntries) {
    const payment = paymentsByReference.get(entry.paymentReference);

    if (!payment) {
      violations.push({
        code: "LEDGER_PAYMENT_MISSING",
        orderId: entry.orderId,
        ledgerEntryId: entry.id,
        message: `Ledger entry ${entry.id} references missing payment ${entry.paymentReference}.`,
      });
      continue;
    }

    if (
      payment.status !== "succeeded" ||
      payment.orderId !== entry.orderId ||
      payment.milestoneId !== entry.milestoneId ||
      payment.amountKobo !== entry.amountKobo ||
      ledgerTypeByPaymentType[payment.type] !== entry.type
    ) {
      violations.push({
        code: "LEDGER_PAYMENT_MISMATCH",
        orderId: entry.orderId,
        ledgerEntryId: entry.id,
        paymentId: payment.id,
        message: `Ledger entry ${entry.id} does not match succeeded payment ${payment.id}.`,
      });
    }
  }

  for (const payment of snapshot.payments) {
    if (payment.status !== "succeeded") {
      continue;
    }

    const hasEntry = snapshot.ledgerEntries.some(
      (entry) =>
        entry.paymentReference === payment.reference &&
        entry.orderId === payment.orderId &&
        entry.milestoneId === payment.milestoneId &&
        entry.amountKobo === payment.amountKobo &&
        entry.type === ledgerTypeByPaymentType[payment.type],
    );

    if (!hasEntry) {
      violations.push({
        code: "PAYMENT_LEDGER_MISSING",
        orderId: payment.orderId,
        paymentId: payment.id,
        message: `Succeeded payment ${payment.id} has no matching ledger entry.`,
      });
    }
  }

  return violations;
}

export async function reconcileStore(
  store: Pick<RepositoryClient, "getReconcileSnapshot">,
): Promise<ReconcileViolation[]> {
  return reconcileSnapshot(await store.getReconcileSnapshot());
}

export function formatReconcileReport(
  violations: ReconcileViolation[],
): string {
  if (violations.length === 0) {
    return "PASS";
  }

  return violations
    .map((violation) => `${violation.code}: ${violation.message}`)
    .join("\n");
}
