import { randomUUID } from "node:crypto";
import { getDemoUser } from "@/lib/demoSession";
import { handlePaymentEvent, signPaymentEvent } from "@/server/paymentWebhook";
import { demoStore } from "@/server/store";
import type { PaymentEvent, PaymentEventStatus } from "@/types";

// MOVE TO BACKEND (replaced by the real provider in Block 10): this route stands
// in for the payment provider. It authenticates the demo buyer, builds a signed
// event, and delivers it to the same handler used by the provider webhook.
export async function POST(request: Request) {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first." },
      { status: 401 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const payload =
    typeof body === "object" && body !== null
      ? (body as { paymentId?: unknown; status?: unknown })
      : {};

  if (
    typeof payload.paymentId !== "string" ||
    (payload.status !== "succeeded" && payload.status !== "failed")
  ) {
    return Response.json(
      { error: "A payment ID and a valid simulated status are required." },
      { status: 400 },
    );
  }

  const payment = demoStore
    .getPayments()
    .find((item) => item.id === payload.paymentId);

  if (!payment) {
    return Response.json({ error: "Payment not found." }, { status: 404 });
  }

  const order = demoStore.getOrder(payment.orderId);

  if (!order) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }

  if (user.role !== "buyer" || order.buyerId !== user.id) {
    return Response.json(
      { error: "Only the buyer on this order can simulate the payment." },
      { status: 403 },
    );
  }

  if (payment.type !== "funding") {
    return Response.json(
      { error: "Only funding payments are simulated in this block." },
      { status: 400 },
    );
  }

  const status = payload.status as PaymentEventStatus;
  const event: PaymentEvent = {
    eventId: randomUUID(),
    paymentReference: payment.reference,
    type: status === "succeeded" ? "funding.succeeded" : "funding.failed",
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    timestamp: new Date().toISOString(),
  };

  const rawBody = JSON.stringify(event);
  const result = await handlePaymentEvent({
    rawBody,
    signature: signPaymentEvent(rawBody),
  });

  return Response.json(result.body, { status: result.status });
}
