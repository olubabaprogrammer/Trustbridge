import type { Order, User } from "@/types";

export function canViewOrder(order: Order, user: User): boolean {
  if (order.realm !== user.realm) {
    return false;
  }

  if (user.role === "reviewer") {
    return true;
  }

  return user.role === "buyer"
    ? order.buyerId === user.id
    : order.sellerId === user.id;
}

export function getVisibleOrderIds(orders: Order[], user: User): Set<string> {
  return new Set(
    orders.filter((order) => canViewOrder(order, user)).map((order) => order.id),
  );
}
