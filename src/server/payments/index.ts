import type { OrderPaymentLedger } from "@/types";
import { paymentLedger, summarizeLedgerEntries } from "./ledger";
import type { PaymentProvider } from "./provider";
import { simulatedPaymentProvider } from "./simulatedProvider";

export const paymentProvider: PaymentProvider = simulatedPaymentProvider;

export async function getOrderPaymentLedger(
  orderId: string,
): Promise<OrderPaymentLedger> {
  const entries = [...(await paymentLedger.getEntries(orderId))].sort((a, b) =>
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
