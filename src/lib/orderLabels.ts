import type {
  MilestoneStatus,
  OrderEventType,
  OrderStatus,
} from "@/types";

export const orderStatusOrder: readonly OrderStatus[] = [
  "draft",
  "awaiting_acceptance",
  "awaiting_funding",
  "in_progress",
  "awaiting_delivery",
  "completed",
  "disputed",
  "cancelled",
];

export const orderStatusLabels: Record<OrderStatus, string> = {
  draft: "Draft",
  awaiting_acceptance: "Awaiting buyer acceptance",
  awaiting_funding: "Awaiting funding",
  in_progress: "In progress",
  awaiting_delivery: "Awaiting delivery confirmation",
  completed: "Completed",
  disputed: "Disputed",
  cancelled: "Cancelled",
};

export const milestoneStatusLabels: Record<MilestoneStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  submitted: "Submitted",
  approved: "Approved",
  disputed: "Disputed",
};

export const orderEventLabels: Record<OrderEventType, string> = {
  send_agreement: "Send agreement",
  accept_agreement: "Accept agreement",
  decline_agreement: "Decline agreement",
  fund_order: "Fund order (simulated)",
  start_milestone: "Start milestone",
  submit_milestone: "Submit milestone",
  request_milestone_changes: "Request changes",
  approve_milestone: "Approve milestone",
  mark_delivered: "Mark delivered",
  confirm_delivery: "Confirm delivery",
  open_dispute: "Open dispute",
  resolve_dispute_release: "Resolve dispute: release to seller",
  resolve_dispute_refund: "Resolve dispute: refund buyer",
  cancel_order: "Cancel order",
};
