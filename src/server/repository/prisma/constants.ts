import type {
  AuditAction,
  BusinessCategory,
  CompletionTiming,
  CurrencyCode,
  DemoVerificationCheckName,
  DemoVerificationStatus,
  DisputeOutcome,
  DisputeReasonCategory,
  DisputeStatus,
  EvidenceType,
  MilestoneStatus,
  OrderEventType,
  OrderStatus,
  PaymentEventType,
  PaymentLedgerEntryType,
  PaymentStatus,
  PaymentType,
  SellerTrustEvent,
  UserRole,
} from "@/types";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

export const USER_ROLES = ["buyer", "seller", "reviewer"] as const satisfies readonly UserRole[];
type _UserRoles = Assert<Equal<(typeof USER_ROLES)[number], UserRole>>;

export const BUSINESS_CATEGORIES = ["fashion"] as const satisfies readonly BusinessCategory[];
type _BusinessCategories = Assert<Equal<(typeof BUSINESS_CATEGORIES)[number], BusinessCategory>>;

export const ORDER_STATUSES = [
  "draft",
  "awaiting_acceptance",
  "awaiting_funding",
  "in_progress",
  "awaiting_delivery",
  "completed",
  "disputed",
  "cancelled",
] as const satisfies readonly OrderStatus[];
type _OrderStatuses = Assert<Equal<(typeof ORDER_STATUSES)[number], OrderStatus>>;

export const MILESTONE_STATUSES = [
  "pending",
  "in_progress",
  "submitted",
  "approved",
  "disputed",
  "closed_by_dispute",
] as const satisfies readonly MilestoneStatus[];
type _MilestoneStatuses = Assert<Equal<(typeof MILESTONE_STATUSES)[number], MilestoneStatus>>;

export const ORDER_EVENT_TYPES = [
  "send_agreement",
  "accept_agreement",
  "decline_agreement",
  "fund_order",
  "start_milestone",
  "submit_milestone",
  "request_milestone_changes",
  "approve_milestone",
  "mark_delivered",
  "confirm_delivery",
  "open_dispute",
  "take_dispute_case",
  "resolve_dispute_release",
  "resolve_dispute_refund",
  "resolve_dispute_split",
  "withdraw_dispute",
  "cancel_order",
] as const satisfies readonly OrderEventType[];
type _OrderEventTypes = Assert<Equal<(typeof ORDER_EVENT_TYPES)[number], OrderEventType>>;

export const CURRENCIES = ["NGN"] as const satisfies readonly CurrencyCode[];
type _Currencies = Assert<Equal<(typeof CURRENCIES)[number], CurrencyCode>>;

export const PAYMENT_TYPES = [
  "funding",
  "milestone_release",
  "refund",
] as const satisfies readonly PaymentType[];
type _PaymentTypes = Assert<Equal<(typeof PAYMENT_TYPES)[number], PaymentType>>;

export const PAYMENT_STATUSES = [
  "pending",
  "succeeded",
  "failed",
] as const satisfies readonly PaymentStatus[];
type _PaymentStatuses = Assert<Equal<(typeof PAYMENT_STATUSES)[number], PaymentStatus>>;

export const LEDGER_ENTRY_TYPES = [
  "funded",
  "released",
  "refunded",
] as const satisfies readonly PaymentLedgerEntryType[];
type _LedgerEntryTypes = Assert<Equal<(typeof LEDGER_ENTRY_TYPES)[number], PaymentLedgerEntryType>>;

export const EVIDENCE_TYPES = [
  "image",
  "document",
  "note",
] as const satisfies readonly EvidenceType[];
type _EvidenceTypes = Assert<Equal<(typeof EVIDENCE_TYPES)[number], EvidenceType>>;

export const DISPUTE_STATUSES = [
  "open",
  "under_review",
  "resolved_buyer",
  "resolved_seller",
  "resolved_split",
  "withdrawn",
] as const satisfies readonly DisputeStatus[];
type _DisputeStatuses = Assert<Equal<(typeof DISPUTE_STATUSES)[number], DisputeStatus>>;

export const DISPUTE_OUTCOMES = [
  "seller_upheld",
  "buyer_upheld",
  "split",
  "withdrawn",
] as const satisfies readonly DisputeOutcome[];
type _DisputeOutcomes = Assert<Equal<(typeof DISPUTE_OUTCOMES)[number], DisputeOutcome>>;

export const DISPUTE_REASON_CATEGORIES = [
  "work_not_delivered",
  "work_not_as_agreed",
  "buyer_unresponsive",
  "payment_problem",
  "other",
] as const satisfies readonly DisputeReasonCategory[];
type _DisputeReasonCategories = Assert<Equal<(typeof DISPUTE_REASON_CATEGORIES)[number], DisputeReasonCategory>>;

export const AUDIT_ACTIONS = [
  "order.created",
  "agreement.created",
  "agreement.sent",
  "agreement.accepted",
  "agreement.declined",
  "payment.funded",
  "milestone.started",
  "milestone.submitted",
  "milestone.changes_requested",
  "milestone.approved",
  "delivery.marked",
  "delivery.confirmed",
  "funds.released",
  "dispute.opened",
  "dispute.resolved",
  "dispute.taken",
  "dispute.evidence_submitted",
  "dispute.withdrawn",
  "order.cancelled",
] as const satisfies readonly AuditAction[];
type _AuditActions = Assert<Equal<(typeof AUDIT_ACTIONS)[number], AuditAction>>;

export const VERIFICATION_CHECK_NAMES = [
  "identity",
  "business_registration",
  "phone",
] as const satisfies readonly DemoVerificationCheckName[];
type _VerificationCheckNames = Assert<Equal<(typeof VERIFICATION_CHECK_NAMES)[number], DemoVerificationCheckName>>;

export const VERIFICATION_STATUSES = [
  "demo_verified",
  "unverified",
] as const satisfies readonly DemoVerificationStatus[];
type _VerificationStatuses = Assert<Equal<(typeof VERIFICATION_STATUSES)[number], DemoVerificationStatus>>;

export const COMPLETION_TIMINGS = [
  "on_time",
  "late",
] as const satisfies readonly CompletionTiming[];
type _CompletionTimings = Assert<Equal<(typeof COMPLETION_TIMINGS)[number], CompletionTiming>>;

export const TRUST_EVENT_KINDS = [
  "completed",
  "cancelled",
  "dispute",
] as const satisfies readonly SellerTrustEvent["kind"][];
type _TrustEventKinds = Assert<Equal<(typeof TRUST_EVENT_KINDS)[number], SellerTrustEvent["kind"]>>;

export const CANCELLED_BY = ["buyer", "seller"] as const;
export const PAYMENT_EVENT_TYPES = [
  "funding.succeeded",
  "funding.failed",
  "release.succeeded",
  "refund.succeeded",
] as const satisfies readonly PaymentEventType[];
type _PaymentEventTypes = Assert<Equal<(typeof PAYMENT_EVENT_TYPES)[number], PaymentEventType>>;
