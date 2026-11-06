import type { AuditLogEntry, Order } from "@/types";

export function appendAuditEntry(order: Order, entry: AuditLogEntry): Order {
  return {
    ...order,
    auditLog: [...(order.auditLog ?? []), entry],
  };
}
