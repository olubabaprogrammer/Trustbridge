import { getDemoUser } from "@/lib/demoSession";
import { demoStore } from "@/server/store";
import type { EvidenceItem, Order, User } from "@/types";

type OrderRouteContext = {
  params: Promise<{ id: string }>;
};

function canViewOrder(order: Order, user: User): boolean {
  if (user.role === "reviewer") {
    return true;
  }

  return user.role === "buyer"
    ? order.buyerId === user.id
    : order.sellerId === user.id;
}

export async function GET(
  _request: Request,
  context: OrderRouteContext,
) {
  const user = await getDemoUser();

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

  if (!canViewOrder(order, user)) {
    return Response.json(
      { error: "You do not have access to this order." },
      { status: 403 },
    );
  }

  const evidence: EvidenceItem[] = await demoStore.getEvidenceByOrderId(id);

  return Response.json(evidence);
}
