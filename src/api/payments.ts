import { fetchJson, postJson } from "@/api/client";
import type { Order, PaymentRecord, PaymentEvent } from "@/types";

export type PaymentEventResponse = {
  processed: boolean;
  result?: "funded" | "failed" | "duplicate";
  order?: Order;
};

export async function getPaymentsByOrderId(
  orderId: string,
): Promise<PaymentRecord[]> {
  return fetchJson<PaymentRecord[]>(
    `/api/payments?orderId=${encodeURIComponent(orderId)}`,
  );
}

export async function getPayment(id: string): Promise<PaymentRecord> {
  return fetchJson<PaymentRecord>(`/api/payments/${encodeURIComponent(id)}`);
}

export async function createOrderPayment(orderId: string): Promise<PaymentRecord> {
  return postJson<PaymentRecord>(
    `/api/orders/${encodeURIComponent(orderId)}/fund`,
  );
}

export async function submitPaymentEvent(
  event: PaymentEvent,
): Promise<PaymentEventResponse> {
  return postJson<PaymentEventResponse>("/api/payments/events", event);
}
