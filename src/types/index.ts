export type UserRole = "buyer" | "seller" | "reviewer";

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  businessId: string | null;
  createdAt: string;
};

export type BusinessCategory = "fashion";

export type Business = {
  id: string;
  ownerId: string;
  name: string;
  category: BusinessCategory;
  description: string;
  location: string;
};

export type OrderStatus =
  | "draft"
  | "awaiting_acceptance"
  | "awaiting_funding"
  | "in_progress"
  | "awaiting_delivery"
  | "completed"
  | "disputed"
  | "cancelled";

export type MilestoneStatus =
  | "pending"
  | "in_progress"
  | "submitted"
  | "approved"
  | "disputed";

export type OrderEventType =
  | "send_agreement"
  | "accept_agreement"
  | "decline_agreement"
  | "fund_order"
  | "start_milestone"
  | "submit_milestone"
  | "request_milestone_changes"
  | "approve_milestone"
  | "mark_delivered"
  | "confirm_delivery"
  | "open_dispute"
  | "resolve_dispute_release"
  | "resolve_dispute_refund"
  | "cancel_order";

export type OrderEvent = {
  type: OrderEventType;
  milestoneId?: string;
  reason?: string;
};

export type CurrencyCode = "NGN";

export type Milestone = {
  id: string;
  agreementId: string;
  orderId: string;
  position: number;
  title: string;
  description: string;
  amountKobo: number;
  dueDate: string;
  status: MilestoneStatus;
  submittedAt: string | null;
  approvedAt: string | null;
};

export type OrderAgreement = {
  id: string;
  orderId: string;
  acceptanceCriteria: string;
  cancellationTerms: string;
  refundTerms: string;
  deliveryDeadline: string;
  createdBySellerAt: string;
  acceptedByBuyerAt: string | null;
  milestones: Milestone[];
};

export type Order = {
  id: string;
  reference: string;
  buyerId: string;
  sellerId: string;
  businessId: string;
  title: string;
  description: string;
  quantity: number;
  totalAmountKobo: number;
  currency: CurrencyCode;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  agreement: OrderAgreement | null;
  auditLog?: AuditLogEntry[];
};

export type PaymentType = "funding" | "milestone_release" | "refund";

export type PaymentStatus = "pending" | "succeeded" | "failed";

export type PaymentLedgerEntryType = "funded" | "released" | "refunded";

export type PaymentLedgerEntry = {
  id: string;
  paymentReference: string;
  orderId: string;
  milestoneId: string | null;
  type: PaymentLedgerEntryType;
  amountKobo: number;
  idempotencyKey: string;
  createdAt: string;
};

export type PaymentLedgerSummary = {
  fundedKobo: number;
  releasedKobo: number;
  refundedKobo: number;
  heldKobo: number;
};

export type OrderPaymentLedger = {
  orderId: string;
  summary: PaymentLedgerSummary;
  entries: PaymentLedgerEntry[];
};

export type PaymentEventStatus = "succeeded" | "failed";

export type PaymentEventType =
  | "funding.succeeded"
  | "funding.failed"
  | "release.succeeded";

export type PaymentEvent = {
  eventId: string;
  paymentReference: string;
  type: PaymentEventType;
  amountKobo: number;
  currency: CurrencyCode;
  timestamp: string;
};

export type PaymentRecord = {
  id: string;
  orderId: string;
  milestoneId: string | null;
  type: PaymentType;
  amountKobo: number;
  currency: CurrencyCode;
  status: PaymentStatus;
  reference: string;
  eventId: string | null;
  simulated: true;
  createdAt: string;
};

export type EvidenceType = "image" | "document" | "note";

export type EvidenceItem = {
  id: string;
  orderId: string;
  milestoneId: string;
  submittedBy: string;
  type: EvidenceType;
  title: string;
  description: string;
  url: string | null;
  createdAt: string;
};

export type DisputeStatus =
  | "open"
  | "under_review"
  | "resolved_buyer"
  | "resolved_seller"
  | "resolved_split";

export type Dispute = {
  id: string;
  orderId: string;
  milestoneId: string | null;
  raisedBy: string;
  assignedReviewerId: string | null;
  reason: string;
  description: string;
  status: DisputeStatus;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

export type AuditAction =
  | "order.created"
  | "agreement.created"
  | "agreement.sent"
  | "agreement.accepted"
  | "agreement.declined"
  | "payment.funded"
  | "milestone.started"
  | "milestone.submitted"
  | "milestone.changes_requested"
  | "milestone.approved"
  | "delivery.marked"
  | "delivery.confirmed"
  | "funds.released"
  | "dispute.opened"
  | "dispute.resolved"
  | "order.cancelled";

export type AuditLogEntry = {
  id: string;
  orderId: string;
  actorId: string;
  actorRole: UserRole;
  action: AuditAction;
  event: OrderEventType;
  description: string;
  milestoneId: string | null;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus | null;
  reason?: string;
  createdAt: string;
};

export type SellerPerformanceEventType =
  | "order_completed"
  | "order_cancelled"
  | "dispute_opened"
  | "dispute_lost"
  | "on_time_delivery"
  | "late_delivery";

export type SellerPerformanceEvent = {
  id: string;
  sellerId: string;
  orderId: string;
  type: SellerPerformanceEventType;
  note: string;
  occurredAt: string;
};
