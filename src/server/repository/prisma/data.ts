import type { Prisma } from "@prisma/client";

import type {
  AuditLogEntry,
  Dispute,
  DisputeDecision,
  DisputeDecisionProgress,
  Milestone,
  Order,
  OrderAgreement,
} from "@/types";
import type { DisputeDecisionAttempt } from "../types";
import { toKobo, toNullableKobo } from "./mappers";

export function orderScalars(order: Order): Prisma.OrderUpdateManyMutationInput {
  return {
    reference: order.reference,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    businessId: order.businessId,
    title: order.title,
    description: order.description,
    quantity: order.quantity,
    totalAmountKobo: toKobo(order.totalAmountKobo, "order", "totalAmountKobo"),
    currency: order.currency,
    status: order.status,
    version: order.version,
    realm: order.realm,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function milestoneCreateData(
  milestone: Milestone,
): Prisma.MilestoneCreateWithoutAgreementInput {
  return {
    id: milestone.id,
    orderId: milestone.orderId,
    position: milestone.position,
    title: milestone.title,
    description: milestone.description,
    amountKobo: toKobo(milestone.amountKobo, "milestone", "amountKobo"),
    dueDate: milestone.dueDate,
    status: milestone.status,
    submittedAt: milestone.submittedAt,
    approvedAt: milestone.approvedAt,
  };
}

export function agreementCreateData(
  agreement: OrderAgreement,
): Prisma.OrderAgreementCreateWithoutOrderInput {
  return {
    id: agreement.id,
    acceptanceCriteria: agreement.acceptanceCriteria,
    cancellationTerms: agreement.cancellationTerms,
    refundTerms: agreement.refundTerms,
    deliveryDeadline: agreement.deliveryDeadline,
    createdBySellerAt: agreement.createdBySellerAt,
    acceptedByBuyerAt: agreement.acceptedByBuyerAt,
    milestones: {
      create: agreement.milestones.map(milestoneCreateData),
    },
  };
}

export function auditCreateData(
  entry: AuditLogEntry,
): Prisma.AuditLogEntryCreateWithoutOrderInput {
  return {
    id: entry.id,
    actorId: entry.actorId,
    actorRole: entry.actorRole,
    action: entry.action,
    event: entry.event,
    description: entry.description,
    milestoneId: entry.milestoneId,
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    reason: entry.reason,
    createdAt: entry.createdAt,
  };
}

export function orderCreateData(order: Order): Prisma.OrderCreateInput {
  return {
    id: order.id,
    reference: order.reference,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    businessId: order.businessId,
    title: order.title,
    description: order.description,
    quantity: order.quantity,
    totalAmountKobo: toKobo(order.totalAmountKobo, "order", "totalAmountKobo"),
    currency: order.currency,
    status: order.status,
    version: 1,
    realm: order.realm,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    agreement: order.agreement
      ? { create: agreementCreateData(order.agreement) }
      : undefined,
    auditLog: order.auditLog?.length
      ? { create: order.auditLog.map(auditCreateData) }
      : undefined,
  };
}

export function decisionCreateData(
  decision: DisputeDecision,
): Prisma.DisputeDecisionCreateWithoutDisputeInput {
  return {
    outcome: decision.outcome,
    amountKobo: toKobo(decision.amountKobo, "dispute decision", "amountKobo"),
    releaseKobo: toNullableKobo(
      decision.releaseKobo,
      "dispute decision",
      "releaseKobo",
    ),
    refundKobo: toNullableKobo(
      decision.refundKobo,
      "dispute decision",
      "refundKobo",
    ),
    explanation: decision.explanation,
    reviewerId: decision.reviewerId,
    decidedAt: decision.decidedAt,
    idempotencyKey: decision.idempotencyKey,
  };
}

export function legCreateData(
  attempt: DisputeDecisionAttempt,
): Prisma.DisputeDecisionLegCreateWithoutAttemptInput[] {
  return [attempt.releaseLeg, attempt.refundLeg]
    .filter((leg): leg is NonNullable<typeof leg> => leg !== null)
    .map((leg) => ({
      kind: attempt.releaseLeg === leg ? "release" : "refund",
      reference: leg.reference,
      idempotencyKey: leg.idempotencyKey,
      amountKobo: toKobo(leg.amountKobo, "dispute decision leg", "amountKobo"),
      done: leg.done,
    }));
}

export function attemptCreateData(
  attempt: DisputeDecisionAttempt,
): Prisma.DisputeDecisionAttemptCreateInput {
  return {
    id: attempt.id,
    outcome: attempt.outcome,
    amountKobo: toKobo(
      attempt.amountKobo,
      "dispute decision attempt",
      "amountKobo",
    ),
    releaseKobo: toNullableKobo(
      attempt.releaseKobo,
      "dispute decision attempt",
      "releaseKobo",
    ),
    refundKobo: toNullableKobo(
      attempt.refundKobo,
      "dispute decision attempt",
      "refundKobo",
    ),
    explanation: attempt.explanation,
    reviewerId: attempt.reviewerId,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    dispute: { connect: { id: attempt.disputeId } },
    legs: { create: legCreateData(attempt) },
  };
}

export function disputeCreateData(
  dispute: Dispute,
  realm: string,
): Prisma.DisputeCreateInput {
  return {
    id: dispute.id,
    orderId: dispute.orderId,
    milestoneId: dispute.milestoneId,
    raisedBy: dispute.raisedBy,
    realm,
    assignedReviewerId: dispute.assignedReviewerId,
    reasonCategory: dispute.reasonCategory,
    description: dispute.description,
    status: dispute.status,
    responseDeadlineAt: dispute.responseDeadlineAt,
    heldAtOpeningKobo: toKobo(
      dispute.heldAtOpeningKobo,
      "dispute",
      "heldAtOpeningKobo",
    ),
    outcome: dispute.outcome,
    version: 1,
    createdAt: dispute.createdAt,
    updatedAt: dispute.updatedAt,
    resolvedAt: dispute.resolvedAt,
    evidence: dispute.evidence.length
      ? {
          create: dispute.evidence.map((item) => ({
            id: item.id,
            orderId: item.orderId,
            milestoneId: item.milestoneId,
            submittedBy: item.submittedBy,
            submittedByRole: item.submittedByRole,
            description: item.description,
            url: item.url,
            isClaim: item.isClaim,
            createdAt: item.createdAt,
          })),
        }
      : undefined,
    decision: dispute.decision
      ? { create: decisionCreateData(dispute.decision) }
      : undefined,
    pendingDecision: dispute.pendingDecision
      ? {
          create: {
            id: `att_${dispute.id}`,
            outcome: dispute.pendingDecision.outcome,
            amountKobo: toKobo(
              dispute.pendingDecision.amountKobo,
              "dispute decision attempt",
              "amountKobo",
            ),
            releaseKobo: toNullableKobo(
              dispute.pendingDecision.releaseKobo,
              "dispute decision attempt",
              "releaseKobo",
            ),
            refundKobo: toNullableKobo(
              dispute.pendingDecision.refundKobo,
              "dispute decision attempt",
              "refundKobo",
            ),
            explanation: dispute.pendingDecision.explanation,
            reviewerId: dispute.pendingDecision.reviewerId,
            startedAt: dispute.pendingDecision.startedAt,
            completedAt: null,
            legs: {
              create: legCreateData({
                ...dispute.pendingDecision,
                id: `att_${dispute.id}`,
                disputeId: dispute.id,
                completedAt: null,
              }),
            },
          },
        }
      : undefined,
  };
}

export function pendingAttemptCreateData(
  disputeId: string,
  pending: DisputeDecisionProgress,
): Prisma.DisputeDecisionAttemptCreateWithoutDisputeInput {
  const attempt: DisputeDecisionAttempt = {
    ...pending,
    id: `att_${disputeId}`,
    disputeId,
    completedAt: null,
  };

  return {
    id: attempt.id,
    outcome: attempt.outcome,
    amountKobo: toKobo(
      attempt.amountKobo,
      "dispute decision attempt",
      "amountKobo",
    ),
    releaseKobo: toNullableKobo(
      attempt.releaseKobo,
      "dispute decision attempt",
      "releaseKobo",
    ),
    refundKobo: toNullableKobo(
      attempt.refundKobo,
      "dispute decision attempt",
      "refundKobo",
    ),
    explanation: attempt.explanation,
    reviewerId: attempt.reviewerId,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    legs: { create: legCreateData(attempt) },
  };
}
