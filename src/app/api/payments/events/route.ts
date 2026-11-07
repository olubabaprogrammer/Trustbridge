import { processPaymentEvent } from "@/server/paymentEvents";
import { demoStore } from "@/server/store";

// MOVE TO BACKEND (replaced by the real provider and database in Blocks 9–10): the
// simulated provider webhook is received here and then applied server-side.

const statusByErrorCode: Record<string, number> = {
  PAYMENT_NOT_FOUND: 404,
  PAYMENT_AMOUNT_MISMATCH: 400,
  INVALID_TRANSITION: 409,
  NOT_ALLOWED_FOR_ROLE: 403,
  ACTOR_NOT_PARTY: 403,
  GUARD_FAILED: 409,
};

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body.", code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  const payload =
    typeof body === "object" && body !== null
      ? (body as {
          eventId?: unknown;
          paymentReference?: unknown;
          status?: unknown;
          amountKobo?: unknown;
        })
      : {};

  if (
    typeof payload.eventId !== "string" ||
    typeof payload.paymentReference !== "string" ||
    (payload.status !== "succeeded" && payload.status !== "failed") ||
    typeof payload.amountKobo !== "number"
  ) {
    return Response.json(
      { error: "Invalid payment event.", code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  const payment = demoStore.getPaymentByReference(payload.paymentReference);

  const outcome = processPaymentEvent({
    event: {
      eventId: payload.eventId,
      paymentReference: payload.paymentReference,
      status: payload.status,
      amountKobo: payload.amountKobo,
    },
    payment,
    order: payment ? demoStore.getOrder(payment.orderId) : null,
  });

  if (!outcome.ok) {
    return Response.json(
      { error: outcome.message, code: outcome.code },
      { status: statusByErrorCode[outcome.code] ?? 400 },
    );
  }

  if (outcome.result === "duplicate") {
    return Response.json({ processed: false, result: "duplicate" });
  }

  const storedPayment = payment;

  if (storedPayment) {
    storedPayment.eventId = payload.eventId;
    storedPayment.status = payload.status;

    demoStore.updatePayment(storedPayment);
  }

  if (outcome.result === "failed") {
    return Response.json({ processed: true, result: "failed", order: outcome.order });
  }

  const fundedOrder = outcome.order;

  demoStore.updateOrder(fundedOrder);

  return Response.json({
    processed: true,
    result: "funded",
    order: fundedOrder,
  });
}
