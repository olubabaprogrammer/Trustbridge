import { handlePaymentEvent } from "@/server/paymentWebhook";

// MOVE TO BACKEND (replaced by the real provider and database in Blocks 9–10):
// this endpoint accepts signed provider events only. The browser must never call
// it directly; simulated events are delivered by the server-side simulator.
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-payment-signature");
  const result = await handlePaymentEvent({ rawBody, signature });

  return Response.json(result.body, { status: result.status });
}
