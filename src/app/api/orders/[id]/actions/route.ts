import { transition, type TransitionErrorCode } from "@/domain/orderStateMachine";
import { getDemoUser } from "@/lib/demoSession";
import { demoStore } from "@/server/store";

type ActionRouteContext = {
  params: Promise<{ id: string }>;
};

const block4Events = [
  "send_agreement",
  "accept_agreement",
  "decline_agreement",
  "cancel_order",
] as const;

type Block4Event = (typeof block4Events)[number];

const statusByErrorCode: Record<TransitionErrorCode, number> = {
  INVALID_TRANSITION: 409,
  NOT_ALLOWED_FOR_ROLE: 403,
  ACTOR_NOT_PARTY: 403,
  GUARD_FAILED: 409,
};

function isBlock4Event(value: unknown): value is Block4Event {
  return (
    typeof value === "string" &&
    (block4Events as readonly string[]).includes(value)
  );
}

// MOVE TO BACKEND (replace with real auth in Block 10): the actor comes from
// the unsigned demo cookie. The server, not the browser, runs the transition.
export async function POST(
  request: Request,
  context: ActionRouteContext,
) {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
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
      ? (body as { type?: unknown; milestoneId?: unknown })
      : {};

  if (!isBlock4Event(payload.type)) {
    return Response.json(
      {
        error:
          "That action is not available in Block 4. Use send, accept, decline or cancel.",
        code: "EVENT_NOT_AVAILABLE",
      },
      { status: 400 },
    );
  }

  if (
    payload.milestoneId !== undefined &&
    typeof payload.milestoneId !== "string"
  ) {
    return Response.json(
      { error: "milestoneId must be a string.", code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  const result = transition(
    order,
    { type: payload.type, milestoneId: payload.milestoneId },
    { id: user.id, role: user.role },
    new Date().toISOString(),
  );

  if (!result.ok) {
    return Response.json(
      {
        error: result.error.message,
        code: result.error.code,
        guard: result.error.guard,
      },
      { status: statusByErrorCode[result.error.code] },
    );
  }

  demoStore.updateOrder(result.order);

  return Response.json({
    order: result.order,
    auditEntry: result.auditEntry,
  });
}
