import { getSessionUser } from "@/lib/session";
import { withdrawDispute } from "@/server/disputes";
import { demoStore } from "@/server/store";

type DisputeRouteContext = {
  params: Promise<{ id: string }>;
};

const statusByErrorCode: Record<string, number> = {
  DISPUTE_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  ACTOR_NOT_PARTY: 403,
  NOT_ALLOWED_FOR_ROLE: 403,
  DISPUTE_DECISION_IN_PROGRESS: 409,
  INVALID_TRANSITION: 409,
  GUARD_FAILED: 409,
};

export async function POST(
  _request: Request,
  context: DisputeRouteContext,
) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  if (user.role !== "buyer" && user.role !== "seller") {
    return Response.json(
      { error: "Only the buyer or seller who opened a dispute can withdraw it.", code: "NOT_ALLOWED_FOR_ROLE" },
      { status: 403 },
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

  if (!order || order.realm !== user.realm) {
    return Response.json(
      { error: "Dispute not found.", code: "DISPUTE_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (dispute.raisedBy !== user.id) {
    return Response.json(
      { error: "Only the person who opened this dispute can withdraw it.", code: "ACTOR_NOT_PARTY" },
      { status: 403 },
    );
  }

  const result = await withdrawDispute({
    disputeId: id,
    actorId: user.id,
    now: new Date().toISOString(),
  });

  if (!result.ok) {
    return Response.json(
      { error: result.message, code: result.code, guard: result.guard },
      { status: statusByErrorCode[result.code] ?? 400 },
    );
  }

  return Response.json(
    { dispute: result.dispute, order: result.order },
    { status: 200 },
  );
}
