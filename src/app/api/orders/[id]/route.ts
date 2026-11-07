import { auditLogsByOrderId } from "@/data/auditLogs";
import { validateOrderAgreementDraft } from "@/domain/orderAgreement";
import { getDemoUser } from "@/lib/demoSession";
import { applyAgreementEdit } from "@/server/orderDrafts";
import { demoStore } from "@/server/store";
import type { Order, User } from "@/types";

type OrderRouteContext = {
  params: Promise<{ id: string }>;
};

// MOVE TO BACKEND (replace with real auth in Block 10): the 403 check must be
// enforced by a real server-side authorization layer, not only in the UI.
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
  const order = demoStore.getOrder(id);

  if (!order) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }

  if (!canViewOrder(order, user)) {
    return Response.json(
      { error: "You do not have access to this order." },
      { status: 403 },
    );
  }

  return Response.json({
    ...order,
    auditLog: order.auditLog ?? auditLogsByOrderId[order.id] ?? [],
  });
}

// MOVE TO BACKEND (replace with real auth in Block 10): the seller identity
// comes from the demo cookie. Only the owning seller can edit a draft.
export async function PATCH(
  request: Request,
  context: OrderRouteContext,
) {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  if (user.role !== "seller") {
    return Response.json(
      {
        error: "Only sellers can edit order agreements.",
        code: "NOT_ALLOWED_FOR_ROLE",
      },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const order = demoStore.getOrder(id);

  if (!order) {
    return Response.json(
      { error: "Order not found.", code: "ORDER_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (order.sellerId !== user.id) {
    return Response.json(
      {
        error: "Only the seller on this order can edit it.",
        code: "ACTOR_NOT_PARTY",
      },
      { status: 403 },
    );
  }

  if (order.status !== "draft") {
    return Response.json(
      {
        error: "Only draft orders can be edited.",
        code: "ORDER_NOT_EDITABLE",
      },
      { status: 409 },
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

  const now = new Date().toISOString();
  const validation = validateOrderAgreementDraft(body, now);

  if (!validation.ok) {
    return Response.json(
      {
        error: "Check the highlighted fields.",
        code: "VALIDATION_FAILED",
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 },
    );
  }

  const buyer = demoStore
    .getUsers()
    .find(
      (item) => item.id === validation.value.buyerId && item.role === "buyer",
    );

  if (!buyer) {
    return Response.json(
      {
        error: "Choose a demo buyer.",
        code: "VALIDATION_FAILED",
        fieldErrors: { buyerId: "Choose a demo buyer." },
      },
      { status: 400 },
    );
  }

  const updatedOrder = applyAgreementEdit(order, validation.value, now);

  demoStore.updateOrder(updatedOrder);

  return Response.json(updatedOrder);
}
