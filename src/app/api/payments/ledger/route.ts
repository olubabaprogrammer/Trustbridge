import { getSessionUser } from "@/lib/session";
import { canViewOrder } from "@/server/orderAccess";
import { getOrderPaymentLedger } from "@/server/payments";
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

  if (!orderId) {
    return Response.json(
      {
        error:
          "Add an orderId query parameter to load that order's payment ledger.",
        code: "ORDER_ID_REQUIRED",
      },
      { status: 400 },
    );
  }

  const order = await demoStore.getOrder(orderId);

  if (!order || order.realm !== user.realm) {
    return Response.json(
      { error: "Order not found.", code: "ORDER_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (!canViewOrder(order, user)) {
    return Response.json(
      {
        error: "You do not have access to this order's payment ledger.",
        code: "FORBIDDEN",
      },
      { status: 403 },
    );
  }

  return Response.json(await getOrderPaymentLedger(orderId));
}
