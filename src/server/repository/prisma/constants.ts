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

export const USER_ROLES = ["buyer", "seller", "reviewer"] as const satisfies readonly UserRole[];

export const BUSINESS_CATEGORIES = ["fashion"] as const satisfies readonly BusinessCategory[];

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

export const MILESTONE_STATUSES = [
  "pending",
  "in_progress",
  "submitted",
  "approved",
  "disputed",
  "closed_by_dispute",
] as const satisfies readonly MilestoneStatus[];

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

export const CURRENCIES = ["NGN"] as const satisfies readonly CurrencyCode[];

export const PAYMENT_TYPES = [
  "funding",
  "milestone_release",
  "refund",
] as const satisfies readonly PaymentType[];

export const PAYMENT_STATUSES = [
  "pending",
  "succeeded",
  "failed",
] as const satisfies readonly PaymentStatus[];

export const LEDGER_ENTRY_TYPES = [
  "funded",
  "released",
  "refunded",
] as const satisfies readonly PaymentLedgerEntryType[];

export const EVIDENCE_TYPES = [
  "image",
  "document",
  "note",
] as const satisfies readonly EvidenceType[];

export const DISPUTE_STATUSES = [
  "open",
  "under_review",
  "resolved_buyer",
  "resolved_seller",
  "resolved_split",
  "withdrawn",
] as const satisfies readonly DisputeStatus[];

export const DISPUTE_OUTCOMES = [
  "seller_upheld",
  "buyer_upheld",
  "split",
  "withdrawn",
] as const satisfies readonly DisputeOutcome[];

export const DISPUTE_REASON_CATEGORIES = [
  "work_not_delivered",
  "work_not_as_agreed",
  "buyer_unresponsive",
  "payment_problem",
  "other",
] as const satisfies readonly DisputeReasonCategory[];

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

export const VERIFICATION_CHECK_NAMES = [
  "identity",
  "business_registration",
  "phone",
] as const satisfies readonly DemoVerificationCheckName[];

export const VERIFICATION_STATUSES = [
  "demo_verified",
  "unverified",
] as const satisfies readonly DemoVerificationStatus[];

export const COMPLETION_TIMINGS = [
  "on_time",
  "late",
] as const satisfies readonly CompletionTiming[];

export const TRUST_EVENT_KINDS = [
  "completed",
  "cancelled",
  "dispute",
] as const satisfies readonly SellerTrustEvent["kind"][];

export const CANCELLED_BY = ["buyer", "seller"] as const;
export const PAYMENT_EVENT_TYPES = [
  "funding.succeeded",
  "funding.failed",
  "release.succeeded",
  "refund.succeeded",
] as const satisfies readonly PaymentEventType[];
