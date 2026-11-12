import { getSessionUser } from "@/lib/session";
import { canViewOrder } from "@/server/orderAccess";
import { demoStore } from "@/server/store";
import type { EvidenceItem } from "@/types";

type OrderRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: Request,
  context: OrderRouteContext,
) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const order = await demoStore.getOrder(id);

  if (!order) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }

  if (order.realm !== user.realm) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }

  if (!canViewOrder(order, user)) {
    return Response.json(
      { error: "You do not have access to this order." },
      { status: 403 },
    );
  }

  const evidence: EvidenceItem[] = await demoStore.getEvidenceByOrderId(id);

  return Response.json(evidence);
}
