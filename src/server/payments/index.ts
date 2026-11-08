import type { PaymentProvider } from "./provider";
import { simulatedPaymentProvider } from "./simulatedProvider";

export const paymentProvider: PaymentProvider = simulatedPaymentProvider;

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
