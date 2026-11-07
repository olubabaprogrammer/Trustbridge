import { auditLogsByOrderId } from "@/data/auditLogs";
import { orders } from "@/data/orders";
import { getDemoUser } from "@/lib/demoSession";
import type { Order, User } from "@/types";

type OrderRouteContext = {
  params: Promise<{ id: string }>;
};

// MOVE TO BACKEND (replace with real auth in Block 10): the 403 check must be
// enforced by a real server-side authorization layer, not only in the UI.
function canViewOrder(order: Order, user: User): boolean {
  if (user.role === "reviewer") {
    return true;
  }

  return user.role === "buyer"
    ? order.buyerId === user.id
    : order.sellerId === user.id;
}

export async function GET(
  _request: Request,
  context: OrderRouteContext,
) {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const order = orders.find((item) => item.id === id);

  if (!order) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }

  if (!canViewOrder(order, user)) {
    return Response.json(
      { error: "You do not have access to this order." },
      { status: 403 },
    );
  }

  return Response.json({
    ...order,
    auditLog: auditLogsByOrderId[order.id] ?? [],
  });
}
