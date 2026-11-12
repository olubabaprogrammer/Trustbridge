import { getSessionUser } from "@/lib/session";
import { demoStore } from "@/server/store";
import { submitDisputeEvidence } from "@/server/disputes";

type DisputeRouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(
  request: Request,
  context: DisputeRouteContext,
) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const dispute = await demoStore.getDispute(id);

  if (!dispute) {
    return Response.json(
      { error: "Dispute not found.", code: "DISPUTE_NOT_FOUND" },
      { status: 404 },
    );
  }

  const order = await demoStore.getOrder(dispute.orderId);

  if (!order) {
    return Response.json(
      { error: "Order not found.", code: "ORDER_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (order.realm !== user.realm) {
    return Response.json(
      { error: "Dispute not found.", code: "DISPUTE_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (user.role !== "buyer" && user.role !== "seller") {
    return Response.json(
      { error: "Only buyers and sellers can submit dispute evidence.", code: "NOT_ALLOWED_FOR_ROLE" },
      { status: 403 },
    );
  }

  if (order.buyerId !== user.id && order.sellerId !== user.id) {
    return Response.json(
      { error: "Only the buyer or seller on this order can submit dispute evidence.", code: "ACTOR_NOT_PARTY" },
      { status: 403 },
    );
  }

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
      ? (body as { description?: unknown; url?: unknown })
      : {};

  if (typeof payload.description !== "string") {
    return Response.json(
      { error: "Dispute evidence requires a written description.", code: "DISPUTE_DESCRIPTION_REQUIRED" },
      { status: 400 },
    );
  }

  const description = payload.description.trim();

  if (description.length === 0) {
    return Response.json(
      { error: "Dispute evidence requires a written description.", code: "DISPUTE_DESCRIPTION_REQUIRED" },
      { status: 400 },
    );
  }

  if (description.length > 2000) {
    return Response.json(
      { error: `Dispute evidence must be 2000 characters or fewer; this one is ${description.length}.`, code: "DISPUTE_DESCRIPTION_TOO_LONG" },
      { status: 400 },
    );
  }

  const url =
    typeof payload.url === "string" && payload.url.trim().length > 0
      ? payload.url.trim()
      : null;

  const result = await submitDisputeEvidence({
    disputeId: id,
    actor: { id: user.id, role: user.role },
    description,
    url: url && /^https?:\/\/\S+$/.test(url) ? url : null,
    now: new Date().toISOString(),
  });

  if (!result.ok) {
    return Response.json({ error: result.message, code: result.code }, { status: 409 });
  }

  return Response.json(
    { dispute: result.dispute, disclaimer: result.disclaimer },
    { status: 200 },
  );
}
