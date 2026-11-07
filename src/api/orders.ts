import { fetchJson } from "@/api/client";
import type { Order } from "@/types";

export async function getOrders(): Promise<Order[]> {
  return fetchJson<Order[]>("/api/orders");
}

export async function getOrder(id: string): Promise<Order> {
  return fetchJson<Order>(`/api/orders/${encodeURIComponent(id)}`);
}
