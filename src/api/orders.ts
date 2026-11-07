import { fetchJson, patchJson, postJson } from "@/api/client";
import type { OrderAgreementDraft } from "@/domain/orderAgreement";
import type { AuditLogEntry, Order, OrderEventType } from "@/types";

export type OrderActionResponse = {
  order: Order;
  auditEntry: AuditLogEntry;
};

export async function getOrders(): Promise<Order[]> {
  return fetchJson<Order[]>("/api/orders");
}

export async function getOrder(id: string): Promise<Order> {
  return fetchJson<Order>(`/api/orders/${encodeURIComponent(id)}`);
}

export async function createOrder(draft: OrderAgreementDraft): Promise<Order> {
  return postJson<Order>("/api/orders", draft);
}

export async function updateOrder(
  id: string,
  draft: OrderAgreementDraft,
): Promise<Order> {
  return patchJson<Order>(
    `/api/orders/${encodeURIComponent(id)}`,
    draft,
  );
}

export async function applyOrderAction(
  id: string,
  event: { type: OrderEventType; milestoneId?: string },
): Promise<OrderActionResponse> {
  return postJson<OrderActionResponse>(
    `/api/orders/${encodeURIComponent(id)}/actions`,
    event,
  );
}
