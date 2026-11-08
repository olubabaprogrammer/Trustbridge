import type { OrderPaymentLedger } from "@/types";
import { paymentLedger, summarizeLedgerEntries } from "./ledger";
import type { PaymentProvider } from "./provider";
import { simulatedPaymentProvider } from "./simulatedProvider";

export const paymentProvider: PaymentProvider = simulatedPaymentProvider;

export function getOrderPaymentLedger(orderId: string): OrderPaymentLedger {
  const entries = [...paymentLedger.getEntries(orderId)].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  return {
    orderId,
    summary: summarizeLedgerEntries(entries),
    entries,
  };
}

export type {
  CreateFundingPaymentInput,
  PaymentEventDelivery,
  PaymentEventResult,
  PaymentProvider,
  RefundInput,
  ReleaseFundsErrorCode,
  ReleaseFundsInput,
  ReleaseFundsResult,
} from "./provider";
