import { getSessionUser } from "@/lib/session";
import { isDisputeVisible, openDispute } from "@/server/disputes";
import { demoStore } from "@/server/store";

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
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const order = await demoStore.getOrder(id);

  if (!order || order.realm !== user.realm) {
    return Response.json(
      { error: "Order not found.", code: "ORDER_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (!(await isDisputeVisible(id, user))) {
    return Response.json(
      { error: "You do not have access to this order's disputes.", code: "FORBIDDEN" },
      { status: 403 },
    );
  }

  return Response.json(await demoStore.getDisputesByOrderId(id), {
    status: 200,
  });
}

const reasonCategories = [
  "work_not_delivered",
  "work_not_as_agreed",
  "buyer_unresponsive",
  "payment_problem",
  "other",
];

export async function POST(
  request: Request,
  context: OrderRouteContext,
) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const order = await demoStore.getOrder(id);

  if (!order || order.realm !== user.realm) {
    return Response.json(
      { error: "Order not found.", code: "ORDER_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (user.role !== "buyer" && user.role !== "seller") {
    return Response.json(
      { error: "Only buyers and sellers can open a dispute.", code: "NOT_ALLOWED_FOR_ROLE" },
      { status: 403 },
    );
  }

  if (order.buyerId !== user.id && order.sellerId !== user.id) {
    return Response.json(
      { error: "Only the buyer or seller on this order can open a dispute.", code: "ACTOR_NOT_PARTY" },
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
      ? (body as { reasonCategory?: unknown; description?: unknown })
      : {};

  if (
    typeof payload.reasonCategory !== "string" ||
    !reasonCategories.includes(payload.reasonCategory as (typeof reasonCategories)[number])
  ) {
    return Response.json(
      {
        error:
          "A dispute reason category is required. Choose from work not delivered, work not as agreed, buyer unresponsive, payment problem or other.",
        code: "DISPUTE_REASON_REQUIRED",
      },
      { status: 400 },
    );
  }

  if (typeof payload.description !== "string") {
    return Response.json(
      { error: "A written dispute description is required.", code: "DISPUTE_DESCRIPTION_REQUIRED" },
      { status: 400 },
    );
  }

  const description = payload.description.trim();

  if (description.length === 0) {
    return Response.json(
      { error: "A written dispute description is required (1 to 2000 characters).", code: "DISPUTE_DESCRIPTION_REQUIRED" },
      { status: 400 },
    );
  }

  if (description.length > 2000) {
    return Response.json(
      { error: `The dispute description must be 2000 characters or fewer; this one is ${description.length}.`, code: "DISPUTE_DESCRIPTION_TOO_LONG" },
      { status: 400 },
    );
  }

  const result = await openDispute({
    orderId: id,
    actor: { id: user.id, role: user.role },
    reasonCategory: payload.reasonCategory,
    description,
    now: new Date().toISOString(),
  });

  if (!result.ok) {
    const status =
      result.code === "INVALID_TRANSITION" || result.code === "GUARD_FAILED"
        ? 409
        : result.code === "NOT_ALLOWED_FOR_ROLE" || result.code === "ACTOR_NOT_PARTY"
          ? 403
          : 400;

    return Response.json(
      { error: result.message, code: result.code, guard: result.guard },
      { status },
    );
  }

  return Response.json({ dispute: result.dispute, order: result.order }, { status: 201 });
}
