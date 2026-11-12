import type { RepositoryClient } from "@/server/repository/types";
import type { CurrencyCode, PaymentRecord } from "@/types";

export type CreateFundingPaymentInput = {
  orderId: string;
  amountKobo: number;
  currency: CurrencyCode;
};

export type ReleaseFundsInput = {
  orderId: string;
  milestoneId?: string | null;
  amountKobo: number;
  reference?: string;
  idempotencyKey?: string;
  store?: RepositoryClient;
};

export type ReleaseFundsErrorCode =
  | "ORDER_NOT_FOUND"
  | "RELEASE_INVALID_AMOUNT"
  | "RELEASE_MILESTONE_NOT_FOUND"
  | "RELEASE_AMOUNT_MISMATCH"
  | "RELEASE_NOT_FUNDED"
  | "RELEASE_EXCEEDS_HELD"
  | "RELEASE_EVENT_REJECTED"
  | "RELEASE_CONFLICT"
  | "DISPUTE_OPEN";

export type ReleaseFundsResult =
  | { ok: true; duplicate: boolean; payment: PaymentRecord }
  | { ok: false; code: ReleaseFundsErrorCode; message: string };

export type RefundInput = {
  paymentId: string;
  orderId: string;
  milestoneId?: string | null;
  amountKobo: number;
  reason: string;
  reference?: string;
  idempotencyKey?: string;
};

export type DisputeErrorCode =
  | "DISPUTE_NOT_FOUND"
  | "DISPUTE_NOT_UNDER_REVIEW"
  | "DISPUTE_REVIEWER_MISMATCH"
  | "DISPUTE_AMOUNT_MISMATCH"
  | "DISPUTE_PARTIAL_NOT_ALLOWED";

export type DisputeDecisionResult =
  | { ok: true; duplicate: boolean; payment: PaymentRecord }
  | { ok: false; code: DisputeErrorCode | ReleaseFundsErrorCode; message: string };

export type ReleaseDisputeFundsInput = {
  disputeId: string;
  reviewerId: string;
  amountKobo: number;
  reference?: string;
  idempotencyKey?: string;
  allowPartial?: boolean;
  store?: RepositoryClient;
};

export type RefundDisputeInput = {
  disputeId: string;
  reviewerId: string;
  amountKobo: number;
  reason: string;
  reference?: string;
  idempotencyKey?: string;
  allowPartial?: boolean;
  store?: RepositoryClient;
};

export type PaymentEventDelivery = {
  rawBody: string;
  signature: string | null;
  now?: number;
};

export type PaymentEventResult = {
  status: number;
  body: unknown;
};

export interface PaymentProvider {
  createFundingPayment(input: CreateFundingPaymentInput): Promise<PaymentRecord>;
  receiveEvent(input: PaymentEventDelivery): Promise<PaymentEventResult>;
  releaseFunds(input: ReleaseFundsInput): Promise<ReleaseFundsResult>;
  refund(input: RefundInput): Promise<never>;
  releaseDisputeFunds(input: ReleaseDisputeFundsInput): Promise<DisputeDecisionResult>;
  refundDispute(input: RefundDisputeInput): Promise<DisputeDecisionResult>;
}
