import { getSessionUser } from "@/lib/session";
import { canViewOrder, getVisibleOrderIds } from "@/server/orderAccess";
import { demoStore } from "@/server/store";

export async function GET(request: Request) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first." },
      { status: 401 },
    );
  }

  const orderId = new URL(request.url).searchParams.get("orderId");
  const payments = await demoStore.getPayments();

  if (orderId) {
    const order = await demoStore.getOrder(orderId);

    if (!order) {
      return Response.json({ error: "Order not found." }, { status: 404 });
    }

    if (!canViewOrder(order, user)) {
      return Response.json(
        { error: "You do not have access to this order." },
        { status: 403 },
      );
    }

    return Response.json(
      payments.filter((payment) => payment.orderId === orderId),
    );
  }

  const visibleOrderIds = getVisibleOrderIds(
    await demoStore.getOrders(),
    user,
  );

  return Response.json(
    payments.filter((payment) => visibleOrderIds.has(payment.orderId)),
  );
}
