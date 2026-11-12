import { getSessionUser } from "@/lib/session";
import { demoStore } from "@/server/store";
import { isDisputeVisible } from "@/server/disputes";

type DisputeRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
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

  if (!(await isDisputeVisible(dispute.orderId, user))) {
    return Response.json(
      { error: "You do not have access to this dispute.", code: "FORBIDDEN" },
      { status: 403 },
    );
  }

  return Response.json(dispute, { status: 200 });
}
