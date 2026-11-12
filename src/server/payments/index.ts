import type { OrderPaymentLedger } from "@/types";
import type { RepositoryClient } from "@/server/repository/types";
import { paymentLedger, summarizeLedgerEntries } from "./ledger";
import type { PaymentProvider } from "./provider";
import { simulatedPaymentProvider } from "./simulatedProvider";

export const paymentProvider: PaymentProvider = simulatedPaymentProvider;

export async function getHeldKobo(
  orderId: string,
  store?: Pick<RepositoryClient, "getLedgerEntries">,
): Promise<number> {
  const entries = store
    ? (await store.getLedgerEntries()).filter(
        (entry) => entry.orderId === orderId,
      )
    : await paymentLedger.getEntries(orderId);

  return summarizeLedgerEntries(entries).heldKobo;
}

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
