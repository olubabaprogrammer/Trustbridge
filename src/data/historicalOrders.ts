import type {
  AuditLogEntry,
  Milestone,
  Order,
  PaymentLedgerEntry,
  PaymentRecord,
} from "@/types";

import {
  dateOnlyOf,
  endOfDayIso,
  fixtureDaysFrom,
  fixtureMonthsAgo,
} from "./seedDates";

type HistoricalSpec = {
  id: string;
  reference: string;
  sellerId: string;
  sellerName: string;
  businessId: string;
  buyerId: string;
  buyerName: string;
  title: string;
  description: string;
  amountKobo: number;
  monthsAgo: number;
  lateByDays: number;
};

const specs: HistoricalSpec[] = [
  {
    id: "ord_hist_0901",
    reference: "TB-2025-0901",
    sellerId: "usr_seller_amara",
    sellerName: "Amara Okafor",
    businessId: "biz_amara",
    buyerId: "usr_buyer_chiamaka",
    buyerName: "Chiamaka Eze",
    title: "Silk Wrap Dress",
    description: "A made-to-measure silk wrap dress for a family celebration.",
    amountKobo: 7_500_000,
    monthsAgo: 11,
    lateByDays: 0,
  },
  {
    id: "ord_hist_0902",
    reference: "TB-2025-0902",
    sellerId: "usr_seller_amara",
    sellerName: "Amara Okafor",
    businessId: "biz_amara",
    buyerId: "usr_buyer_david",
    buyerName: "David Adeyemi",
    title: "Linen Two-Piece",
    description: "A linen top and trousers set for a destination wedding.",
    amountKobo: 12_000_000,
    monthsAgo: 8,
    lateByDays: 0,
  },
  {
    id: "ord_hist_0903",
    reference: "TB-2025-0903",
    sellerId: "usr_seller_amara",
    sellerName: "Amara Okafor",
    businessId: "biz_amara",
    buyerId: "usr_buyer_chiamaka",
    buyerName: "Chiamaka Eze",
    title: "Beaded Evening Set",
    description: "A hand-beaded evening top with a matching skirt.",
    amountKobo: 18_000_000,
    monthsAgo: 5,
    lateByDays: 0,
  },
  {
    id: "ord_hist_0904",
    reference: "TB-2025-0904",
    sellerId: "usr_seller_amara",
    sellerName: "Amara Okafor",
    businessId: "biz_amara",
    buyerId: "usr_buyer_david",
    buyerName: "David Adeyemi",
    title: "Custom Lace Gown",
    description: "A floor-length lace gown for a December wedding.",
    amountKobo: 26_000_000,
    monthsAgo: 2,
    lateByDays: 2,
  },
  {
    id: "ord_hist_0905",
    reference: "TB-2025-0905",
    sellerId: "usr_seller_tunde",
    sellerName: "Tunde Balogun",
    businessId: "biz_tunde",
    buyerId: "usr_buyer_chiamaka",
    buyerName: "Chiamaka Eze",
    title: "Bridal Robe",
    description: "An embroidered bridal robe with a matching sash.",
    amountKobo: 9_500_000,
    monthsAgo: 9,
    lateByDays: 0,
  },
  {
    id: "ord_hist_0906",
    reference: "TB-2025-0906",
    sellerId: "usr_seller_tunde",
    sellerName: "Tunde Balogun",
    businessId: "biz_tunde",
    buyerId: "usr_buyer_david",
    buyerName: "David Adeyemi",
    title: "Bespoke Agbada",
    description: "A tailored agbada set with hand-finished embroidery.",
    amountKobo: 21_000_000,
    monthsAgo: 4,
    lateByDays: 1,
  },
];

function auditEntry(
  orderId: string,
  id: string,
  actorId: string,
  actorRole: "buyer" | "seller",
  action: AuditLogEntry["action"],
  event: AuditLogEntry["event"],
  description: string,
  milestoneId: string | null,
  fromStatus: AuditLogEntry["fromStatus"],
  toStatus: AuditLogEntry["toStatus"],
  createdAt: string,
): AuditLogEntry {
  return {
    id,
    orderId,
    actorId,
    actorRole,
    action,
    event,
    description,
    milestoneId,
    fromStatus,
    toStatus,
    createdAt,
  };
}

function buildOne(
  spec: HistoricalSpec,
): { order: Order; payments: PaymentRecord[]; ledger: PaymentLedgerEntry[] } {
  const completedAt = fixtureMonthsAgo(spec.monthsAgo);
  const deliveredAt = fixtureDaysFrom(completedAt, -2);
  const deadlineDate =
    spec.lateByDays === 0
      ? dateOnlyOf(fixtureDaysFrom(deliveredAt, 1))
      : dateOnlyOf(fixtureDaysFrom(deliveredAt, -spec.lateByDays));
  const deadline = endOfDayIso(deadlineDate);
  const createdAt = fixtureDaysFrom(deadline, -14, 9);
  const acceptedAt = fixtureDaysFrom(deadline, -13, 9);
  const fundedAt = fixtureDaysFrom(deadline, -12, 9);
  const submittedAt = fixtureDaysFrom(deadline, -5, 9);
  const approvedAt = fixtureDaysFrom(deadline, -4, 9);
  const sequence = spec.id.replace("ord_hist_", "");
  const milestoneId = `ms_hist_${sequence}_1`;
  const agreementId = `agr_hist_${sequence}`;

  const milestone: Milestone = {
    id: milestoneId,
    agreementId,
    orderId: spec.id,
    position: 1,
    title: "Complete the order",
    description: spec.description,
    amountKobo: spec.amountKobo,
    dueDate: deadline,
    status: "approved",
    submittedAt,
    approvedAt,
  };

  const auditLog: AuditLogEntry[] = [
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_1`,
      spec.sellerId,
      "seller",
      "order.created",
      "send_agreement",
      `${spec.sellerName} created order ${spec.reference}.`,
      null,
      null,
      "draft",
      createdAt,
    ),
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_2`,
      spec.sellerId,
      "seller",
      "agreement.sent",
      "send_agreement",
      `Agreement sent for ${spec.reference}.`,
      null,
      "draft",
      "awaiting_acceptance",
      createdAt,
    ),
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_3`,
      spec.buyerId,
      "buyer",
      "agreement.accepted",
      "accept_agreement",
      `${spec.buyerName} accepted the agreement for ${spec.reference}.`,
      null,
      "awaiting_acceptance",
      "awaiting_funding",
      acceptedAt,
    ),
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_4`,
      spec.buyerId,
      "buyer",
      "payment.funded",
      "fund_order",
      `Simulated funding completed for ${spec.reference}.`,
      null,
      "awaiting_funding",
      "in_progress",
      fundedAt,
    ),
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_5`,
      spec.sellerId,
      "seller",
      "milestone.submitted",
      "submit_milestone",
      `Seller submitted milestone "Complete the order".`,
      milestoneId,
      "in_progress",
      "in_progress",
      submittedAt,
    ),
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_6`,
      spec.buyerId,
      "buyer",
      "milestone.approved",
      "approve_milestone",
      `Buyer approved milestone "Complete the order".`,
      milestoneId,
      "in_progress",
      "in_progress",
      approvedAt,
    ),
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_7`,
      spec.sellerId,
      "seller",
      "delivery.marked",
      "mark_delivered",
      `Seller marked order ${spec.reference} as delivered.`,
      null,
      "in_progress",
      "awaiting_delivery",
      deliveredAt,
    ),
    auditEntry(
      spec.id,
      `aud_hist_${sequence}_8`,
      spec.buyerId,
      "buyer",
      "delivery.confirmed",
      "confirm_delivery",
      `Buyer confirmed delivery for ${spec.reference}.`,
      null,
      "awaiting_delivery",
      "completed",
      completedAt,
    ),
  ];

  const order: Order = {
    id: spec.id,
    reference: spec.reference,
    buyerId: spec.buyerId,
    sellerId: spec.sellerId,
    businessId: spec.businessId,
    title: spec.title,
    description: spec.description,
    quantity: 1,
    totalAmountKobo: spec.amountKobo,
    currency: "NGN",
    status: "completed",
    createdAt,
    updatedAt: completedAt,
    agreement: {
      id: agreementId,
      orderId: spec.id,
      acceptanceCriteria: "The finished piece matches the approved measurements.",
      cancellationTerms: "Cancellation follows the agreed milestone terms.",
      refundTerms: "Unapproved milestones are refunded after review.",
      deliveryDeadline: deadline,
      createdBySellerAt: createdAt,
      acceptedByBuyerAt: acceptedAt,
      milestones: [milestone],
    },
    auditLog,
  };

  const fundingReference = `pay_hist_${sequence}_funding`;
  const releaseReference = `pay_hist_${sequence}_ms`;

  const payments: PaymentRecord[] = [
    {
      id: fundingReference,
      orderId: spec.id,
      milestoneId: null,
      type: "funding",
      amountKobo: spec.amountKobo,
      currency: "NGN",
      status: "succeeded",
      reference: fundingReference,
      eventId: `evt_hist_${sequence}_funding`,
      simulated: true,
      createdAt: fundedAt,
    },
    {
      id: releaseReference,
      orderId: spec.id,
      milestoneId,
      type: "milestone_release",
      amountKobo: spec.amountKobo,
      currency: "NGN",
      status: "succeeded",
      reference: releaseReference,
      eventId: `evt_hist_${sequence}_ms`,
      simulated: true,
      createdAt: approvedAt,
    },
  ];

  const ledger: PaymentLedgerEntry[] = [
    {
      id: `led_hist_${sequence}_funding`,
      paymentReference: fundingReference,
      orderId: spec.id,
      milestoneId: null,
      type: "funded",
      amountKobo: spec.amountKobo,
      idempotencyKey: `funding:${fundingReference}`,
      createdAt: fundedAt,
    },
    {
      id: `led_hist_${sequence}_ms`,
      paymentReference: releaseReference,
      orderId: spec.id,
      milestoneId,
      type: "released",
      amountKobo: spec.amountKobo,
      idempotencyKey: `release:${spec.id}:${milestoneId}`,
      createdAt: approvedAt,
    },
  ];

  return { order, payments, ledger };
}

const built = specs.map(buildOne);

export const historicalOrders: Order[] = built.map((item) => item.order);
export const historicalPayments: PaymentRecord[] = built.flatMap(
  (item) => item.payments,
);
export const historicalLedger: PaymentLedgerEntry[] = built.flatMap(
  (item) => item.ledger,
);
