import { auditLogsByOrderId } from "@/data/auditLogs";
import { validateOrderAgreementDraft } from "@/domain/orderAgreement";
import { readTimeZone } from "@/lib/dateOnly";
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
      {
        error:
          "You are not signed in as a demo user. Choose a seller demo account to continue.",
        code: "UNAUTHENTICATED",
      },
      { status: 401 },
    );
  }

  if (user.role !== "seller") {
    return Response.json(
      {
        error:
          "Only sellers can edit order agreements. Switch to a seller demo account.",
        code: "NOT_ALLOWED_FOR_ROLE",
      },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const order = await demoStore.getOrder(id);

  if (!order) {
    return Response.json(
      {
        error:
          "This order no longer exists. Return to the orders list and choose another order.",
        code: "ORDER_NOT_FOUND",
      },
      { status: 404 },
    );
  }

  if (order.sellerId !== user.id) {
    return Response.json(
      {
        error:
          "Only the seller on this order can edit it. Switch to the seller who owns this order.",
        code: "ACTOR_NOT_PARTY",
      },
      { status: 403 },
    );
  }

  if (order.status !== "draft") {
    return Response.json(
      {
        error:
          "This order is no longer a draft, so it cannot be edited. Return to the order to see its current state.",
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
      {
        error:
          "The form could not be read by the server. Reload the page and submit again.",
        code: "INVALID_REQUEST",
      },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const validation = validateOrderAgreementDraft(body, {
    now,
    timeZone: readTimeZone(body),
  });

  if (!validation.ok) {
    const count = Object.keys(validation.fieldErrors).length;

    return Response.json(
      {
        error: `Fix ${count} ${count === 1 ? "field" : "fields"} before saving.`,
        code: "VALIDATION_FAILED",
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 },
    );
  }

  const buyer = (await demoStore.getUsers()).find(
    (item) => item.id === validation.value.buyerId && item.role === "buyer",
  );

  if (!buyer) {
    return Response.json(
      {
        error: "That buyer is not in the demo data. Choose one of the demo buyers from the list.",
        code: "VALIDATION_FAILED",
        fieldErrors: {
          buyerId: {
            code: "BUYER_NOT_FOUND",
            message:
              "That buyer is not in the demo data. Choose one of the demo buyers from the list.",
          },
        },
      },
      { status: 400 },
    );
  }

  const updatedOrder = applyAgreementEdit(order, validation.value, now);

  await demoStore.updateOrder(updatedOrder, order.version);

  return Response.json(updatedOrder);
}
