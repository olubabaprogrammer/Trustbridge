import { getSessionUser } from "@/lib/session";
import { demoStore } from "@/server/store";
import { takeDisputeCase } from "@/server/disputes";

type DisputeRouteContext = {
  params: Promise<{ id: string }>;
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

  if (user.role !== "reviewer") {
    return Response.json(
      { error: "Only a reviewer can take a dispute case.", code: "NOT_ALLOWED_FOR_ROLE" },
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

  const result = await takeDisputeCase({
    disputeId: id,
    reviewerId: user.id,
    now: new Date().toISOString(),
  });

  if (!result.ok) {
    return Response.json({ error: result.message, code: result.code }, { status: 409 });
  }

  return Response.json({ dispute: result.dispute }, { status: 200 });
}
