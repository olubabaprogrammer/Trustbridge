export type InquiryStatus = "open" | "converted" | "declined";

export type InquiryMessage = {
  id: string;
  inquiryId: string;
  senderId: string;
  message: string;
  createdAt: string;
};

export type Inquiry = {
  id: string;
  buyerId: string;
  businessId: string;
  sellerId: string;
  itemTitle: string;
  description: string;
  targetBudgetKobo: number | null;
  targetDeadline: string | null;
  status: InquiryStatus;
  orderId: string | null;
  realm: Realm;
  createdAt: string;
  updatedAt: string;
  messages?: InquiryMessage[];
  business?: Business;
  buyer?: Pick<User, "id" | "fullName">;
  seller?: Pick<User, "id" | "fullName">;
};

export type UserRole = "buyer" | "seller" | "reviewer";

export type Realm = "demo" | "real";

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  businessId: string | null;
  realm: Realm;
  createdAt: string;
};

/** What other people may see about a user. */
export type PublicUser = Pick<User, "id" | "fullName" | "role">;

export type BusinessCategory = "fashion";

export type Business = {
  id: string;
  ownerId: string;
  name: string;
  category: BusinessCategory;
  description: string;
  location: string;
  realm: Realm;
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
  | "disputed"
  | "closed_by_dispute";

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
  | "take_dispute_case"
  | "resolve_dispute_release"
  | "resolve_dispute_refund"
  | "resolve_dispute_split"
  | "withdraw_dispute"
  | "cancel_order";

export type OrderEvent = {
  type: OrderEventType;
  milestoneId?: string;
  reason?: string;
  reasonCategory?: string;
  description?: string;
  amountKobo?: number;
  releaseKobo?: number;
  refundKobo?: number;
  explanation?: string;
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
  version: number;
  realm: Realm;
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
  | "release.succeeded"
  | "refund.succeeded";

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
  idempotencyKey?: string;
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
  | "resolved_split"
  | "withdrawn";

export type DisputeOutcome =
  | "seller_upheld"
  | "buyer_upheld"
  | "split"
  | "withdrawn";

export type DisputeReasonCategory =
  | "work_not_delivered"
  | "work_not_as_agreed"
  | "buyer_unresponsive"
  | "payment_problem"
  | "other";

export type DisputeEvidenceItem = {
  id: string;
  disputeId: string;
  orderId: string;
  milestoneId: string | null;
  submittedBy: string;
  submittedByRole: UserRole;
  description: string;
  url: string | null;
  isClaim: true;
  createdAt: string;
};

export type DisputeDecision = {
  outcome: DisputeOutcome;
  amountKobo: number;
  releaseKobo: number | null;
  refundKobo: number | null;
  explanation: string;
  reviewerId: string;
  decidedAt: string;
  idempotencyKey: string;
};

export type DisputeDecisionLeg = {
  reference: string;
  idempotencyKey: string;
  amountKobo: number;
  done: boolean;
};

export type DisputeDecisionProgress = {
  outcome: DisputeOutcome;
  amountKobo: number;
  releaseKobo: number | null;
  refundKobo: number | null;
  explanation: string;
  reviewerId: string;
  startedAt: string;
  releaseLeg: DisputeDecisionLeg | null;
  refundLeg: DisputeDecisionLeg | null;
};

export type Dispute = {
  id: string;
  orderId: string;
  milestoneId: string | null;
  raisedBy: string;
  assignedReviewerId: string | null;
  reasonCategory: DisputeReasonCategory;
  description: string;
  status: DisputeStatus;
  responseDeadlineAt: string;
  heldAtOpeningKobo: number;
  evidence: DisputeEvidenceItem[];
  decision: DisputeDecision | null;
  pendingDecision?: DisputeDecisionProgress | null;
  outcome: DisputeOutcome | null;
  version: number;
  createdAt: string;
  updatedAt: string;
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
  | "dispute.taken"
  | "dispute.evidence_submitted"
  | "dispute.withdrawn"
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

export type DemoVerificationCheckName =
  | "identity"
  | "business_registration"
  | "phone";

export type DemoVerificationStatus = "demo_verified" | "unverified";

export type DemoVerificationCheck = {
  name: DemoVerificationCheckName;
  status: DemoVerificationStatus;
  checkedAt: string | null;
  explanation: string;
};

export type SellerVerification = {
  businessId: string;
  checks: DemoVerificationCheck[];
};

export type CompletionTiming = "on_time" | "late";

type SellerTrustEventBase = {
  id: string;
  sourceKey: string;
  sellerId: string;
  orderId: string;
  occurredAt: string;
  recordedAt: string;
  note: string;
};

export type SellerTrustCompletionEvent = SellerTrustEventBase & {
  kind: "completed";
  timing: CompletionTiming;
  deadlineDate: string;
  deliveredDate: string;
  completedDate: string;
  orderValueKobo: number;
};

export type SellerTrustCancellationEvent = SellerTrustEventBase & {
  kind: "cancelled";
  cancelledBy: "buyer" | "seller";
  fromStatus: OrderStatus;
};

export type SellerTrustDisputeEvent = SellerTrustEventBase & {
  kind: "dispute";
  disputeId: string;
  outcome: DisputeOutcome;
};

export type SellerTrustEvent =
  | SellerTrustCompletionEvent
  | SellerTrustCancellationEvent
  | SellerTrustDisputeEvent;

export type SellerTrustStats = {
  sellerId: string;
  windowStartDate: string;
  windowEndDate: string;
  completedCount: number;
  onTimeCount: number;
  lateCount: number;
  resolvedBuyerUpheld: number;
  resolvedSellerUpheld: number;
  resolvedSplit: number;
  largestCompletedOrderKobo: number | null;
  allTimeCompletedCount: number;
  smallSample: boolean;
};

export type SessionRecord = {
  id: string;
  userId: string;
  realm: Realm;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
};

export type AuthUser = {
  user: User;
  passwordHash: string | null;
};
