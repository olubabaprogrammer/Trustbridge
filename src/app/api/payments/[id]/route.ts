import { getSessionUser } from "@/lib/session";
import { canViewOrder } from "@/server/orderAccess";
import { demoStore } from "@/server/store";

type PaymentRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: Request,
  context: PaymentRouteContext,
) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const payment = (await demoStore.getPayments()).find(
    (item) => item.id === id,
  );

  if (!payment) {
    return Response.json({ error: "Payment not found." }, { status: 404 });
  }

  const order = await demoStore.getOrder(payment.orderId);

  if (!order || order.realm !== user.realm) {
    return Response.json({ error: "Payment not found." }, { status: 404 });
  }

  if (!canViewOrder(order, user)) {
    return Response.json(
      { error: "You do not have access to this payment." },
      { status: 403 },
    );
  }

  return Response.json(payment);
}
