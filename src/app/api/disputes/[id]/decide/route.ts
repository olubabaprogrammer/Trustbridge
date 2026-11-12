import { getSessionUser } from "@/lib/session";
import { decideDispute } from "@/server/disputes";
import { demoStore } from "@/server/store";

type DisputeRouteContext = {
  params: Promise<{ id: string }>;
};

const decisionActions = ["release", "refund", "split"] as const;

type DecisionAction = (typeof decisionActions)[number];

const statusByErrorCode: Record<string, number> = {
  DISPUTE_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  DISPUTE_ALREADY_DECIDED: 409,
  DISPUTE_NOT_UNDER_REVIEW: 409,
  DISPUTE_REVIEWER_MISMATCH: 403,
  ACTOR_NOT_PARTY: 403,
  DISPUTE_RESPONSE_DEADLINE_PENDING: 409,
  DISPUTE_AMOUNT_MISMATCH: 409,
  DISPUTE_PARTIAL_NOT_ALLOWED: 409,
  DISPUTE_DECISION_IN_PROGRESS: 409,
  DISPUTE_SAVE_FAILED: 500,
  INVALID_TRANSITION: 409,
  GUARD_FAILED: 409,
  NOT_ALLOWED_FOR_ROLE: 403,
  RELEASE_NOT_FUNDED: 409,
  RELEASE_EXCEEDS_HELD: 409,
  RELEASE_EVENT_REJECTED: 502,
  RELEASE_INVALID_AMOUNT: 400,
  RELEASE_CONFLICT: 409,
};

function isDecisionAction(value: unknown): value is DecisionAction {
  return (
    typeof value === "string" &&
    (decisionActions as readonly string[]).includes(value)
  );
}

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

  if (user.role !== "reviewer") {
    return Response.json(
      { error: "Only a reviewer can decide a dispute.", code: "NOT_ALLOWED_FOR_ROLE" },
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
      ? (body as {
          action?: unknown;
          explanation?: unknown;
          amountKobo?: unknown;
          releaseKobo?: unknown;
          refundKobo?: unknown;
        })
      : {};

  if (!isDecisionAction(payload.action)) {
    return Response.json(
      {
        error:
          "Choose a decision action: release, refund or split.",
        code: "DISPUTE_ACTION_REQUIRED",
      },
      { status: 400 },
    );
  }

  if (typeof payload.explanation !== "string") {
    return Response.json(
      {
        error:
          "A written decision explanation is required (1 to 2000 characters).",
        code: "DISPUTE_EXPLANATION_REQUIRED",
      },
      { status: 400 },
    );
  }

  const explanation = payload.explanation.trim();

  if (explanation.length === 0) {
    return Response.json(
      {
        error:
          "A written decision explanation is required (1 to 2000 characters).",
        code: "DISPUTE_EXPLANATION_REQUIRED",
      },
      { status: 400 },
    );
  }

  if (explanation.length > 2000) {
    return Response.json(
      {
        error: `The decision explanation must be 2000 characters or fewer; this one is ${explanation.length}.`,
        code: "DISPUTE_EXPLANATION_TOO_LONG",
      },
      { status: 400 },
    );
  }

  if (
    typeof payload.amountKobo !== "number" ||
    !Number.isSafeInteger(payload.amountKobo)
  ) {
    return Response.json(
      {
        error: "The decision amount in kobo must be a whole number.",
        code: "DISPUTE_AMOUNT_REQUIRED",
      },
      { status: 400 },
    );
  }

  let releaseKobo: number | null = null;
  let refundKobo: number | null = null;

  if (payload.action === "split") {
    if (
      typeof payload.releaseKobo !== "number" ||
      typeof payload.refundKobo !== "number" ||
      !Number.isSafeInteger(payload.releaseKobo) ||
      !Number.isSafeInteger(payload.refundKobo)
    ) {
      return Response.json(
        {
          error:
            "A split requires whole-kobo release and refund amounts.",
          code: "DISPUTE_SPLIT_AMOUNTS_REQUIRED",
        },
        { status: 400 },
      );
    }

    releaseKobo = payload.releaseKobo;
    refundKobo = payload.refundKobo;
  }

  const result = await decideDispute({
    disputeId: id,
    reviewerId: user.id,
    action: payload.action,
    amountKobo: payload.amountKobo,
    releaseKobo,
    refundKobo,
    explanation,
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
