import { getSessionUser } from "@/lib/session";
import { paymentProvider } from "@/server/payments";
import { createSimulatedFundingEvent } from "@/server/payments/simulatedProvider";
import { demoStore } from "@/server/store";
import type { PaymentEventStatus } from "@/types";

// MOVE TO BACKEND (replaced by the real provider in Block 10): this route stands
// in for the payment provider. It authenticates the demo buyer, builds a signed
// event, and delivers it to the same handler used by the provider webhook.
export async function POST(request: Request) {
  if (process.env.PAYMENT_PROVIDER !== "simulated") {
    return Response.json(
      {
        error:
          "Simulated payments are disabled. Set PAYMENT_PROVIDER=simulated to use this demo route.",
        code: "SIMULATION_DISABLED",
      },
      { status: 409 },
    );
  }

  const user = await getSessionUser();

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

  const payment = (await demoStore.getPayments()).find(
    (item) => item.id === payload.paymentId,
  );

  if (!payment) {
    return Response.json({ error: "Payment not found." }, { status: 404 });
  }

  const order = await demoStore.getOrder(payment.orderId);

  if (!order || order.realm !== user.realm) {
    return Response.json({ error: "Payment not found." }, { status: 404 });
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
  const { rawBody, signature } = createSimulatedFundingEvent(payment, status);
  const result = await paymentProvider.receiveEvent({ rawBody, signature });

  return Response.json(result.body, { status: result.status });
}
