import { fetchJson, postJson } from "@/api/client";
import type {
  Order,
  OrderPaymentLedger,
  PaymentRecord,
  PaymentEventStatus,
} from "@/types";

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

export async function getOrderLedger(
  orderId: string,
): Promise<OrderPaymentLedger> {
  return fetchJson<OrderPaymentLedger>(
    `/api/payments/ledger?orderId=${encodeURIComponent(orderId)}`,
  );
}

export async function createOrderPayment(orderId: string): Promise<PaymentRecord> {
  return postJson<PaymentRecord>(
    `/api/orders/${encodeURIComponent(orderId)}/fund`,
  );
}

export async function simulatePayment(
  paymentId: string,
  status: PaymentEventStatus,
): Promise<PaymentEventResponse> {
  return postJson<PaymentEventResponse>("/api/payments/simulate", {
    paymentId,
    status,
  });
}
