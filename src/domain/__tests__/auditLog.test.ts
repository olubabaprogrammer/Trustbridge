import { describe, expect, it } from "vitest";

import { appendAuditEntry } from "../auditLog";
import { makeAuditEntry, makeOrder } from "./fixtures";

describe("appendAuditEntry", () => {
  it("returns a new order with the entry appended", async () => {
    const order = makeOrder();
    const entry = makeAuditEntry();
    const updatedOrder = appendAuditEntry(order, entry);

    expect(updatedOrder).not.toBe(order);
    expect(updatedOrder.auditLog).toEqual([entry]);
    expect(order.auditLog).toBeUndefined();
  });

  it("keeps existing entries without mutating the original log", async () => {
    const firstEntry = makeAuditEntry({ id: "aud_first" });
    const secondEntry = makeAuditEntry({ id: "aud_second" });
    const order = makeOrder({ auditLog: [firstEntry] });
    const updatedOrder = appendAuditEntry(order, secondEntry);

    expect(updatedOrder.auditLog).toEqual([firstEntry, secondEntry]);
    expect(updatedOrder.auditLog).not.toBe(order.auditLog);
    expect(updatedOrder.auditLog?.[0]).toBe(firstEntry);
    expect(order.auditLog).toEqual([firstEntry]);
  });
});
