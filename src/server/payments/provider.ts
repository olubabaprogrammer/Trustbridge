import type { CurrencyCode, PaymentRecord } from "@/types";

export type CreateFundingPaymentInput = {
  orderId: string;
  amountKobo: number;
  currency: CurrencyCode;
};

export type ReleaseFundsInput = {
  paymentId: string;
  orderId: string;
  milestoneId?: string | null;
  amountKobo: number;
};

export type RefundInput = {
  paymentId: string;
  orderId: string;
  milestoneId?: string | null;
  amountKobo: number;
  reason: string;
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
  releaseFunds(input: ReleaseFundsInput): Promise<never>;
  refund(input: RefundInput): Promise<never>;
}
