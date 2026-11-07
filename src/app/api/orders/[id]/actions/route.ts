import { transition, type TransitionErrorCode } from "@/domain/orderStateMachine";
import { getDemoUser } from "@/lib/demoSession";
import { demoStore } from "@/server/store";
import type { EvidenceItem } from "@/types";

type ActionRouteContext = {
  params: Promise<{ id: string }>;
};

const actionEvents = [
  "send_agreement",
  "accept_agreement",
  "decline_agreement",
  "cancel_order",
  "submit_milestone",
] as const;

type ActionEvent = (typeof actionEvents)[number];

const statusByErrorCode: Record<TransitionErrorCode, number> = {
  INVALID_TRANSITION: 409,
  NOT_ALLOWED_FOR_ROLE: 403,
  ACTOR_NOT_PARTY: 403,
  GUARD_FAILED: 409,
};

function isActionEvent(value: unknown): value is ActionEvent {
  return (
    typeof value === "string" &&
    (actionEvents as readonly string[]).includes(value)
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
      ? (body as {
          type?: unknown;
          milestoneId?: unknown;
          evidence?: unknown;
        })
      : {};

  if (!isActionEvent(payload.type)) {
    return Response.json(
      {
        error:
          "That action is not available right now. Use send, accept, decline, cancel or submit milestone evidence.",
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

  const eventType = payload.type;
  const milestoneId = payload.milestoneId ?? undefined;

  let evidenceNote: string | null = null;
  let evidenceUrl: string | null = null;

  if (eventType === "submit_milestone") {
    const evidence =
      payload.evidence && typeof payload.evidence === "object"
        ? (payload.evidence as { note?: unknown; url?: unknown })
        : null;

    const note = evidence?.note;

    if (typeof note !== "string" || note.trim().length === 0) {
      return Response.json(
        {
          error: "Milestone evidence requires a note before submitting.",
          code: "VALIDATION_FAILED",
          fieldErrors: {
            evidence: {
              code: "REQUIRED",
              message: "Evidence note is required.",
            },
          },
        },
        { status: 400 },
      );
    }

    if (note.trim().length > 2000) {
      return Response.json(
        {
          error: "Milestone evidence note must be 2000 characters or fewer.",
          code: "VALIDATION_FAILED",
          fieldErrors: {
            evidence: {
              code: "MAX_LENGTH",
              message: "Evidence note must be 2000 characters or fewer.",
            },
          },
        },
        { status: 400 },
      );
    }

    const rawUrl = evidence?.url;

    if (rawUrl !== undefined && rawUrl !== null) {
      const normalizedUrl = typeof rawUrl === "string" ? rawUrl.trim() : "";

      if (normalizedUrl.length === 0 || !/^https?:\/\/\S+$/.test(normalizedUrl)) {
        return Response.json(
          {
            error: "Milestone evidence link must be a valid http(s) URL.",
            code: "VALIDATION_FAILED",
            fieldErrors: {
              evidence: {
                code: "INVALID_URL",
                message: "Evidence link must be a valid http(s) URL.",
              },
            },
          },
          { status: 400 },
        );
      }

      evidenceUrl = normalizedUrl;
    }

    evidenceNote = note.trim();
  }

  const result = transition(
    order,
    { type: eventType, milestoneId },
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

  let evidence: EvidenceItem | null = null;

  if (eventType === "submit_milestone" && milestoneId) {
    const milestone = order.agreement?.milestones.find(
      (item) => item.id === milestoneId,
    );

    evidence = {
      id: `evi_${milestoneId}_${Date.now()}`,
      orderId: order.id,
      milestoneId,
      submittedBy: user.id,
      type: "note",
      title: milestone?.title ?? "Milestone",
      description: evidenceNote ?? "",
      url: evidenceUrl,
      createdAt: new Date().toISOString(),
    };

    demoStore.createEvidence(evidence);
  }

  demoStore.updateOrder(result.order);

  return Response.json({
    order: result.order,
    auditEntry: result.auditEntry,
    evidence,
  });
}
