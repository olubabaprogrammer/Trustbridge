import { fetchJson, patchJson, postJson } from "@/api/client";
import type { OrderAgreementDraft } from "@/domain/orderAgreement";
import type {
  AuditLogEntry,
  EvidenceItem,
  Order,
  OrderEventType,
} from "@/types";

export type OrderActionRequest = {
  type: OrderEventType;
  milestoneId?: string;
  reason?: string;
  evidence?: { note: string; url?: string };
};

export type OrderActionResponse = {
  order: Order;
  auditEntry: AuditLogEntry;
  evidence?: EvidenceItem | null;
};

export async function getOrders(): Promise<Order[]> {
  return fetchJson<Order[]>("/api/orders");
}

export async function getOrder(id: string): Promise<Order> {
  return fetchJson<Order>(`/api/orders/${encodeURIComponent(id)}`);
}

export async function getEvidenceByOrderId(
  orderId: string,
): Promise<EvidenceItem[]> {
  return fetchJson<EvidenceItem[]>(
    `/api/orders/${encodeURIComponent(orderId)}/evidence`,
  );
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
  action: OrderActionRequest,
): Promise<OrderActionResponse> {
  return postJson<OrderActionResponse>(
    `/api/orders/${encodeURIComponent(id)}/actions`,
    action,
  );
}
