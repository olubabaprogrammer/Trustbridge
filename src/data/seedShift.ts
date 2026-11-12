import type {
  AuditLogEntry,
  Dispute,
  EvidenceItem,
  Order,
  PaymentLedgerEntry,
  PaymentRecord,
  SellerVerification,
  User,
} from "@/types";

export const FIXTURE_SEED_NOW = "2026-11-06T12:00:00.000Z";

function shiftIso(iso: string, seedNow: string): string {
  const delta =
    new Date(seedNow).getTime() - new Date(FIXTURE_SEED_NOW).getTime();

  return new Date(new Date(iso).getTime() + delta).toISOString();
}

function shiftNullableIso(
  iso: string | null,
  seedNow: string,
): string | null {
  return iso ? shiftIso(iso, seedNow) : null;
}

function shiftAuditEntry(
  entry: AuditLogEntry,
  seedNow: string,
): AuditLogEntry {
  return { ...entry, createdAt: shiftIso(entry.createdAt, seedNow) };
}

export function shiftOrder(order: Order, seedNow: string): Order {
  return {
    ...order,
    createdAt: shiftIso(order.createdAt, seedNow),
    updatedAt: shiftIso(order.updatedAt, seedNow),
    agreement: order.agreement
      ? {
          ...order.agreement,
          deliveryDeadline: shiftIso(order.agreement.deliveryDeadline, seedNow),
          createdBySellerAt: shiftIso(
            order.agreement.createdBySellerAt,
            seedNow,
          ),
          acceptedByBuyerAt: shiftNullableIso(
            order.agreement.acceptedByBuyerAt,
            seedNow,
          ),
          milestones: order.agreement.milestones.map((milestone) => ({
            ...milestone,
            dueDate: shiftIso(milestone.dueDate, seedNow),
            submittedAt: shiftNullableIso(milestone.submittedAt, seedNow),
            approvedAt: shiftNullableIso(milestone.approvedAt, seedNow),
          })),
        }
      : null,
    auditLog: order.auditLog?.map((entry) =>
      shiftAuditEntry(entry, seedNow),
    ),
  };
}

export function shiftDispute(dispute: Dispute, seedNow: string): Dispute {
  return {
    ...dispute,
    responseDeadlineAt: shiftIso(dispute.responseDeadlineAt, seedNow),
    createdAt: shiftIso(dispute.createdAt, seedNow),
    updatedAt: shiftIso(dispute.updatedAt, seedNow),
    resolvedAt: shiftNullableIso(dispute.resolvedAt, seedNow),
    evidence: dispute.evidence.map((item) => ({
      ...item,
      createdAt: shiftIso(item.createdAt, seedNow),
    })),
    decision: dispute.decision
      ? {
          ...dispute.decision,
          decidedAt: shiftIso(dispute.decision.decidedAt, seedNow),
        }
      : null,
    pendingDecision: dispute.pendingDecision
      ? {
          ...dispute.pendingDecision,
          startedAt: shiftIso(
            dispute.pendingDecision.startedAt,
            seedNow,
          ),
        }
      : null,
  };
}

export function shiftPayment(
  payment: PaymentRecord,
  seedNow: string,
): PaymentRecord {
  return {
    ...payment,
    createdAt: shiftIso(payment.createdAt, seedNow),
  };
}

export function shiftLedgerEntry(
  entry: PaymentLedgerEntry,
  seedNow: string,
): PaymentLedgerEntry {
  return { ...entry, createdAt: shiftIso(entry.createdAt, seedNow) };
}

export function shiftUser(user: User, seedNow: string): User {
  return { ...user, createdAt: shiftIso(user.createdAt, seedNow) };
}

export function shiftEvidence(
  evidence: EvidenceItem,
  seedNow: string,
): EvidenceItem {
  return { ...evidence, createdAt: shiftIso(evidence.createdAt, seedNow) };
}

export function shiftVerification(
  verification: SellerVerification,
  seedNow: string,
): SellerVerification {
  return {
    ...verification,
    checks: verification.checks.map((check) => ({
      ...check,
      checkedAt: shiftNullableIso(check.checkedAt, seedNow),
    })),
  };
}
