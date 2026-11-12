import type { Prisma } from "@prisma/client";

import { ConstraintViolationError } from "../errors";
import type {
  AuditLogEntry,
  Business,
  CompletionTiming,
  Dispute,
  DisputeDecision,
  DisputeDecisionLeg,
  DisputeEvidenceItem,
  DisputeOutcome,
  DisputeReasonCategory,
  DisputeStatus,
  EvidenceItem,
  EvidenceType,
  Milestone,
  MilestoneStatus,
  Order,
  OrderAgreement,
  OrderEventType,
  OrderStatus,
  PaymentLedgerEntry,
  PaymentLedgerEntryType,
  PaymentRecord,
  PaymentStatus,
  PaymentType,
  SellerTrustEvent,
  SellerTrustEvent as TrustEvent,
  SellerVerification,
  User,
  UserRole,
} from "@/types";
import type { DisputeDecisionAttempt } from "../types";

export const orderInclude = {
  agreement: {
    include: {
      milestones: { orderBy: { position: "asc" } },
    },
  },
  auditLog: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

export const disputeInclude = {
  evidence: { orderBy: { createdAt: "asc" } },
  decision: true,
  pendingDecision: { include: { legs: true } },
} satisfies Prisma.DisputeInclude;

export const attemptInclude = {
  legs: true,
} satisfies Prisma.DisputeDecisionAttemptInclude;

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
export type DisputeRow = Prisma.DisputeGetPayload<{
  include: typeof disputeInclude;
}>;
export type AttemptRow = Prisma.DisputeDecisionAttemptGetPayload<{
  include: typeof attemptInclude;
}>;
export type VerificationRow = Prisma.SellerVerificationGetPayload<{
  include: { checks: true };
}>;

export function toKobo(
  value: number,
  resource: string,
  field: string,
): bigint {
  if (!Number.isSafeInteger(value)) {
    throw new ConstraintViolationError(
      resource,
      `${field} must be a safe integer`,
    );
  }

  return BigInt(value);
}

export function toNullableKobo(
  value: number | null,
  resource: string,
  field: string,
): bigint | null {
  return value === null ? null : toKobo(value, resource, field);
}

export function fromKobo(
  value: bigint,
  resource: string,
  field: string,
): number {
  if (
    value > BigInt(Number.MAX_SAFE_INTEGER) ||
    value < BigInt(Number.MIN_SAFE_INTEGER)
  ) {
    throw new ConstraintViolationError(
      resource,
      `${field} is outside the safe integer range`,
    );
  }

  return Number(value);
}

export function fromNullableKobo(
  value: bigint | null,
  resource: string,
  field: string,
): number | null {
  return value === null ? null : fromKobo(value, resource, field);
}

function required<T>(
  value: T | null,
  resource: string,
  field: string,
): T {
  if (value === null) {
    throw new ConstraintViolationError(resource, `${field} is required`);
  }

  return value;
}

export function mapUser(row: Prisma.UserGetPayload<object>): User {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    role: row.role as UserRole,
    businessId: row.businessId,
    realm: row.realm as User["realm"],
    createdAt: row.createdAt,
  };
}

export function mapBusiness(
  row: Prisma.BusinessGetPayload<object>,
): Business {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    category: row.category as Business["category"],
    description: row.description,
    location: row.location,
    realm: row.realm as Business["realm"],
  };
}

function mapMilestone(row: OrderRow["agreement"] extends null
  ? never
  : NonNullable<OrderRow["agreement"]>["milestones"][number]): Milestone {
  return {
    id: row.id,
    agreementId: row.agreementId,
    orderId: row.orderId,
    position: row.position,
    title: row.title,
    description: row.description,
    amountKobo: fromKobo(row.amountKobo, "milestone", "amountKobo"),
    dueDate: row.dueDate,
    status: row.status as MilestoneStatus,
    submittedAt: row.submittedAt,
    approvedAt: row.approvedAt,
  };
}

function mapAgreement(
  row: NonNullable<OrderRow["agreement"]>,
): OrderAgreement {
  return {
    id: row.id,
    orderId: row.orderId,
    acceptanceCriteria: row.acceptanceCriteria,
    cancellationTerms: row.cancellationTerms,
    refundTerms: row.refundTerms,
    deliveryDeadline: row.deliveryDeadline,
    createdBySellerAt: row.createdBySellerAt,
    acceptedByBuyerAt: row.acceptedByBuyerAt,
    milestones: row.milestones.map(mapMilestone),
  };
}

function mapAudit(row: OrderRow["auditLog"][number]): AuditLogEntry {
  return {
    id: row.id,
    orderId: row.orderId,
    actorId: row.actorId,
    actorRole: row.actorRole as UserRole,
    action: row.action as AuditLogEntry["action"],
    event: row.event as OrderEventType,
    description: row.description,
    milestoneId: row.milestoneId,
    fromStatus: row.fromStatus as OrderStatus | null,
    toStatus: row.toStatus as OrderStatus | null,
    ...(row.reason === null ? {} : { reason: row.reason }),
    createdAt: row.createdAt,
  };
}

export function mapOrder(row: OrderRow): Order {
  return {
    id: row.id,
    reference: row.reference,
    buyerId: row.buyerId,
    sellerId: row.sellerId,
    businessId: row.businessId,
    title: row.title,
    description: row.description,
    quantity: row.quantity,
    totalAmountKobo: fromKobo(row.totalAmountKobo, "order", "totalAmountKobo"),
    currency: row.currency as Order["currency"],
    status: row.status as OrderStatus,
    version: row.version,
    realm: row.realm as Order["realm"],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    agreement: row.agreement ? mapAgreement(row.agreement) : null,
    auditLog: row.auditLog.map(mapAudit),
  };
}

export function mapPayment(
  row: Prisma.PaymentGetPayload<object>,
): PaymentRecord {
  return {
    id: row.id,
    orderId: row.orderId,
    milestoneId: row.milestoneId,
    type: row.type as PaymentType,
    amountKobo: fromKobo(row.amountKobo, "payment", "amountKobo"),
    currency: row.currency as PaymentRecord["currency"],
    status: row.status as PaymentStatus,
    reference: row.reference,
    eventId: row.eventId,
    ...(row.idempotencyKey === null
      ? {}
      : { idempotencyKey: row.idempotencyKey }),
    simulated: true,
    createdAt: row.createdAt,
  };
}

export function mapLedgerEntry(
  row: Prisma.LedgerEntryGetPayload<object>,
): PaymentLedgerEntry {
  return {
    id: row.id,
    paymentReference: row.paymentReference,
    orderId: row.orderId,
    milestoneId: row.milestoneId,
    type: row.type as PaymentLedgerEntryType,
    amountKobo: fromKobo(row.amountKobo, "ledger entry", "amountKobo"),
    idempotencyKey: row.idempotencyKey,
    createdAt: row.createdAt,
  };
}

export function mapEvidence(
  row: Prisma.EvidenceGetPayload<object>,
): EvidenceItem {
  return {
    id: row.id,
    orderId: row.orderId,
    milestoneId: row.milestoneId,
    submittedBy: row.submittedBy,
    type: row.type as EvidenceType,
    title: row.title,
    description: row.description,
    url: row.url,
    createdAt: row.createdAt,
  };
}

function mapDecision(
  row: Prisma.DisputeDecisionGetPayload<object>,
): DisputeDecision {
  return {
    outcome: row.outcome as DisputeOutcome,
    amountKobo: fromKobo(row.amountKobo, "dispute decision", "amountKobo"),
    releaseKobo: fromNullableKobo(
      row.releaseKobo,
      "dispute decision",
      "releaseKobo",
    ),
    refundKobo: fromNullableKobo(
      row.refundKobo,
      "dispute decision",
      "refundKobo",
    ),
    explanation: row.explanation,
    reviewerId: row.reviewerId,
    decidedAt: row.decidedAt,
    idempotencyKey: row.idempotencyKey,
  };
}

function mapDisputeEvidence(
  row: DisputeRow["evidence"][number],
): DisputeEvidenceItem {
  return {
    id: row.id,
    disputeId: row.disputeId,
    orderId: row.orderId,
    milestoneId: row.milestoneId,
    submittedBy: row.submittedBy,
    submittedByRole: row.submittedByRole as UserRole,
    description: row.description,
    url: row.url,
    isClaim: true,
    createdAt: row.createdAt,
  };
}

function mapLeg(
  row: AttemptRow["legs"][number],
): DisputeDecisionLeg {
  return {
    reference: row.reference,
    idempotencyKey: row.idempotencyKey,
    amountKobo: fromKobo(row.amountKobo, "dispute decision leg", "amountKobo"),
    done: row.done,
  };
}

export function mapAttempt(row: AttemptRow): DisputeDecisionAttempt {
  return {
    id: row.id,
    disputeId: row.disputeId,
    outcome: row.outcome as DisputeOutcome,
    amountKobo: fromKobo(
      row.amountKobo,
      "dispute decision attempt",
      "amountKobo",
    ),
    releaseKobo: fromNullableKobo(
      row.releaseKobo,
      "dispute decision attempt",
      "releaseKobo",
    ),
    refundKobo: fromNullableKobo(
      row.refundKobo,
      "dispute decision attempt",
      "refundKobo",
    ),
    explanation: row.explanation,
    reviewerId: row.reviewerId,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    releaseLeg: row.legs.find((leg) => leg.kind === "release")
      ? mapLeg(row.legs.find((leg) => leg.kind === "release")!)
      : null,
    refundLeg: row.legs.find((leg) => leg.kind === "refund")
      ? mapLeg(row.legs.find((leg) => leg.kind === "refund")!)
      : null,
  };
}

export function mapDispute(row: DisputeRow): Dispute {
  return {
    id: row.id,
    orderId: row.orderId,
    milestoneId: row.milestoneId,
    raisedBy: row.raisedBy,
    assignedReviewerId: row.assignedReviewerId,
    reasonCategory: row.reasonCategory as DisputeReasonCategory,
    description: row.description,
    status: row.status as DisputeStatus,
    responseDeadlineAt: row.responseDeadlineAt,
    heldAtOpeningKobo: fromKobo(
      row.heldAtOpeningKobo,
      "dispute",
      "heldAtOpeningKobo",
    ),
    evidence: row.evidence.map(mapDisputeEvidence),
    decision: row.decision ? mapDecision(row.decision) : null,
    ...(row.pendingDecision === null
      ? {}
      : { pendingDecision: mapAttempt(row.pendingDecision) }),
    outcome: row.outcome as DisputeOutcome | null,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    resolvedAt: row.resolvedAt,
  };
}

export function mapTrustEvent(
  row: Prisma.SellerTrustEventGetPayload<object>,
): TrustEvent {
  const base = {
    id: row.id,
    sourceKey: row.sourceKey,
    sellerId: row.sellerId,
    orderId: row.orderId,
    occurredAt: row.occurredAt,
    recordedAt: row.recordedAt,
    note: row.note,
  };

  if (row.kind === "completed") {
    return {
      ...base,
      kind: "completed",
      timing: required(
        row.timing,
        "seller trust event",
        "timing",
      ) as CompletionTiming,
      deadlineDate: required(
        row.deadlineDate,
        "seller trust event",
        "deadlineDate",
      ),
      deliveredDate: required(
        row.deliveredDate,
        "seller trust event",
        "deliveredDate",
      ),
      completedDate: required(
        row.completedDate,
        "seller trust event",
        "completedDate",
      ),
      orderValueKobo: required(
        fromNullableKobo(
          row.orderValueKobo,
          "seller trust event",
          "orderValueKobo",
        ),
        "seller trust event",
        "orderValueKobo",
      ),
    };
  }

  if (row.kind === "cancelled") {
    return {
      ...base,
      kind: "cancelled",
      cancelledBy: required(
        row.cancelledBy,
        "seller trust event",
        "cancelledBy",
      ) as "buyer" | "seller",
      fromStatus: required(
        row.fromStatus,
        "seller trust event",
        "fromStatus",
      ) as OrderStatus,
    };
  }

  return {
    ...base,
    kind: "dispute",
    disputeId: required(
      row.disputeId,
      "seller trust event",
      "disputeId",
    ),
    outcome: required(
      row.outcome,
      "seller trust event",
      "outcome",
    ) as DisputeOutcome,
  };
}

export function mapVerification(row: VerificationRow): SellerVerification {
  return {
    businessId: row.businessId,
    checks: row.checks.map((check) => ({
      name: check.name as SellerVerification["checks"][number]["name"],
      status: check.status as SellerVerification["checks"][number]["status"],
      checkedAt: check.checkedAt,
      explanation: check.explanation,
    })),
  };
}

export type { SellerTrustEvent };
