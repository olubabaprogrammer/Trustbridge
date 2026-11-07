import { randomUUID } from "node:crypto";
import { demoStore } from "@/server/store";
import type { PaymentEvent, PaymentEventStatus, PaymentRecord } from "@/types";
import { signPaymentEvent } from "./config";
import type {
  CreateFundingPaymentInput,
  PaymentEventDelivery,
  PaymentEventResult,
  PaymentProvider,
} from "./provider";
import { handlePaymentEvent } from "./webhook";

export function createSimulatedFundingEvent(
  payment: PaymentRecord,
  status: PaymentEventStatus,
): { rawBody: string; signature: string } {
  const event: PaymentEvent = {
    eventId: randomUUID(),
    paymentReference: payment.reference,
    type: status === "succeeded" ? "funding.succeeded" : "funding.failed",
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    timestamp: new Date().toISOString(),
  };
  const rawBody = JSON.stringify(event);

  return { rawBody, signature: signPaymentEvent(rawBody) };
}

export const simulatedPaymentProvider: PaymentProvider = {
  async createFundingPayment(
    input: CreateFundingPaymentInput,
  ): Promise<PaymentRecord> {
    const now = new Date().toISOString();
    const reference = `pay_${randomUUID()}`;
    const payment: PaymentRecord = {
      id: reference,
      orderId: input.orderId,
      milestoneId: null,
      type: "funding",
      amountKobo: input.amountKobo,
      currency: input.currency,
      status: "pending",
      reference,
      eventId: null,
      simulated: true,
      createdAt: now,
    };

    return demoStore.createPayment(payment);
  },

  async receiveEvent(
    input: PaymentEventDelivery,
  ): Promise<PaymentEventResult> {
    return handlePaymentEvent(input);
  },

  async releaseFunds(): Promise<never> {
    throw new Error("releaseFunds is not implemented until Block 6.");
  },

  async refund(): Promise<never> {
    throw new Error("refund is not implemented until Block 7.");
  },
};
