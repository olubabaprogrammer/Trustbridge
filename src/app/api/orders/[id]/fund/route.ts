import { randomUUID } from "node:crypto";
import { getDemoUser } from "@/lib/demoSession";
import { demoStore } from "@/server/store";
import type { PaymentRecord } from "@/types";

type OrderRouteContext = {
  params: Promise<{ id: string }>;
};

// MOVE TO BACKEND (replaced by the database in Block 9, hardened in Block 10): the
// funding payment is created against a demo order. Real providers would return a
// hosted checkout session here.
export async function POST(
  _request: Request,
  context: OrderRouteContext,
) {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  if (user.role !== "buyer") {
    return Response.json(
      { error: "Only buyers can fund an order.", code: "NOT_ALLOWED_FOR_ROLE" },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const order = demoStore.getOrder(id);

  if (!order) {
    return Response.json(
      { error: "Order not found.", code: "ORDER_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (order.buyerId !== user.id) {
    return Response.json(
      { error: "Only the buyer on this order can fund it.", code: "ACTOR_NOT_PARTY" },
      { status: 403 },
    );
  }

  if (order.status !== "awaiting_funding") {
    return Response.json(
      { error: "Only an order awaiting funding can be funded.", code: "ORDER_NOT_FUNDABLE" },
      { status: 409 },
    );
  }

  const now = new Date().toISOString();
  const reference = `pay_${randomUUID()}`;
  const payment: PaymentRecord = {
    id: reference,
    orderId: order.id,
    milestoneId: null,
    type: "funding",
    amountKobo: order.totalAmountKobo,
    currency: order.currency,
    status: "pending",
    reference,
    eventId: null,
    simulated: true,
    createdAt: now,
  };

  const savedPayment = demoStore.createPayment(payment);

  return Response.json(savedPayment, { status: 201 });
}
