import type { ValidatedOrderAgreement } from "@/domain/orderAgreement";
import type { AuditLogEntry, Milestone, Order, User } from "@/types";

function nextSequence(orders: Order[]): number {
  const highest = orders.reduce((current, order) => {
    const match = /^TB-\d{4}-(\d+)$/.exec(order.reference);

    return match ? Math.max(current, Number(match[1])) : current;
  }, 1000);

  return highest + 1;
}

function buildMilestones(
  value: ValidatedOrderAgreement,
  orderId: string,
  agreementId: string,
  sequence: string,
): Milestone[] {
  return value.milestones.map((milestone, index) => ({
    id: `ms_${sequence}_${index + 1}`,
    agreementId,
    orderId,
    position: index + 1,
    title: milestone.title,
    description: "",
    amountKobo: milestone.amountKobo,
    dueDate: milestone.dueDate,
    status: "pending",
    submittedAt: null,
    approvedAt: null,
  }));
}

export function buildDraftOrder(
  value: ValidatedOrderAgreement,
  seller: User,
  orders: Order[],
  now: string,
): Order {
  const sequence = nextSequence(orders);
  const orderId = `ord_${sequence}`;
  const agreementId = `agr_${sequence}`;
  const reference = `TB-${new Date(now).getUTCFullYear()}-${sequence}`;

  const auditEntry: AuditLogEntry = {
    id: `aud_${orderId}_created_${now}`,
    orderId,
    actorId: seller.id,
    actorRole: "seller",
    action: "order.created",
    event: "send_agreement",
    description: `${seller.fullName} created order ${reference}.`,
    milestoneId: null,
    fromStatus: null,
    toStatus: "draft",
    createdAt: now,
  };

  return {
    id: orderId,
    reference,
    buyerId: value.buyerId,
    sellerId: seller.id,
    businessId: seller.businessId ?? "",
    title: value.title,
    description: value.description,
    quantity: value.quantity,
    totalAmountKobo: value.totalAmountKobo,
    currency: "NGN",
    status: "draft",
    version: 1,
    realm: seller.realm,
    createdAt: now,
    updatedAt: now,
    agreement: {
      id: agreementId,
      orderId,
      acceptanceCriteria: value.acceptanceCriteria,
      cancellationTerms: value.cancellationTerms,
      refundTerms: value.refundTerms,
      deliveryDeadline: value.deliveryDeadline,
      createdBySellerAt: now,
      acceptedByBuyerAt: null,
      milestones: buildMilestones(value, orderId, agreementId, String(sequence)),
    },
    auditLog: [auditEntry],
  };
}

export function applyAgreementEdit(
  order: Order,
  value: ValidatedOrderAgreement,
  now: string,
): Order {
  const sequence = order.id.replace(/^ord_/, "");
  const agreementId = order.agreement?.id ?? `agr_${sequence}`;

  return {
    ...order,
    buyerId: value.buyerId,
    title: value.title,
    description: value.description,
    quantity: value.quantity,
    totalAmountKobo: value.totalAmountKobo,
    updatedAt: now,
    agreement: {
      id: agreementId,
      orderId: order.id,
      acceptanceCriteria: value.acceptanceCriteria,
      cancellationTerms: value.cancellationTerms,
      refundTerms: value.refundTerms,
      deliveryDeadline: value.deliveryDeadline,
      createdBySellerAt: order.agreement?.createdBySellerAt ?? now,
      acceptedByBuyerAt: null,
      milestones: buildMilestones(value, order.id, agreementId, sequence),
    },
  };
}
