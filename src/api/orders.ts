import { fetchJson } from "@/api/client";
import type { Order } from "@/types";

export async function getOrders(): Promise<Order[]> {
  return fetchJson<Order[]>("/api/orders");
}
