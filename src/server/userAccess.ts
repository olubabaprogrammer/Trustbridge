import { canViewOrder } from "@/server/orderAccess";
import { demoStore } from "@/server/store";
import type { PublicUser, User } from "@/types";

/**
 * The people whose names a user may see: themselves and anyone involved in
 * their orders. Reviewers see everyone on their own side. Never emails.
 */
export async function getVisibleUsers(viewer: User): Promise<PublicUser[]> {
  const [users, orders, disputes] = await Promise.all([
    demoStore.getUsers(),
    demoStore.getOrders(),
    demoStore.getDisputes(),
  ]);
  const visibleOrders = orders.filter((order) => canViewOrder(order, viewer));
  const orderIds = new Set(visibleOrders.map((order) => order.id));
  const visibleIds = new Set<string | null | undefined>([
    viewer.id,
    ...visibleOrders.flatMap((order) => [
      order.buyerId,
      order.sellerId,
      ...(order.auditLog ?? []).map((entry) => entry.actorId),
    ]),
    ...disputes
      .filter((dispute) => orderIds.has(dispute.orderId))
      .flatMap((dispute) => [
        dispute.assignedReviewerId,
        dispute.decision?.reviewerId,
      ]),
  ]);

  return users
    .filter(
      (user) =>
        user.realm === viewer.realm &&
        (viewer.role === "reviewer" || visibleIds.has(user.id)),
    )
    .map(({ id, fullName, role }) => ({ id, fullName, role }));
}
