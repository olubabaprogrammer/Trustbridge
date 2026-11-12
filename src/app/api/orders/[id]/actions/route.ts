import { transition, type TransitionErrorCode } from "@/domain/orderStateMachine";
import { formatCurrency } from "@/lib/format";
import { getSessionUser } from "@/lib/session";
import {
  getHeldKobo,
  paymentProvider,
  type ReleaseFundsErrorCode,
  type ReleaseFundsResult,
} from "@/server/payments";
import {
  recordOrderCancelled,
  recordOrderCompleted,
} from "@/server/sellerTrust";
import { VersionConflictError } from "@/server/repository/errors";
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
  "approve_milestone",
  "request_milestone_changes",
  "mark_delivered",
  "confirm_delivery",
] as const;

type ActionEvent = (typeof actionEvents)[number];

const statusByErrorCode: Record<TransitionErrorCode, number> = {
  INVALID_TRANSITION: 409,
  NOT_ALLOWED_FOR_ROLE: 403,
  ACTOR_NOT_PARTY: 403,
  GUARD_FAILED: 409,
};

type ReleaseFailure = Extract<ReleaseFundsResult, { ok: false }>;

class ReleaseAbort extends Error {
  constructor(readonly failure: ReleaseFailure) {
    super(failure.message);
  }
}

const releaseStatusByErrorCode: Record<ReleaseFundsErrorCode, number> = {
  ORDER_NOT_FOUND: 404,
  RELEASE_INVALID_AMOUNT: 400,
  RELEASE_MILESTONE_NOT_FOUND: 404,
  RELEASE_AMOUNT_MISMATCH: 409,
  RELEASE_NOT_FUNDED: 409,
  RELEASE_EXCEEDS_HELD: 409,
  RELEASE_EVENT_REJECTED: 502,
  RELEASE_CONFLICT: 409,
  DISPUTE_OPEN: 409,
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
          reason?: unknown;
          evidence?: unknown;
        })
      : {};

  if (!isActionEvent(payload.type)) {
    return Response.json(
      {
        error:
          "That action is not available right now. Use send, accept, decline, cancel, submit evidence, approve, request changes, mark delivered or confirm delivery.",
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

  if (payload.reason !== undefined && typeof payload.reason !== "string") {
    return Response.json(
      {
        error:
          "The reason for a change request must be text. Enter a reason and try again.",
        code: "INVALID_REQUEST",
      },
      { status: 400 },
    );
  }

  const eventType = payload.type;
  const milestoneId = payload.milestoneId ?? undefined;
  const reason = payload.reason;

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

  const now = new Date().toISOString();
  const result = transition(
    order,
    { type: eventType, milestoneId, reason },
    { id: user.id, role: user.role },
    now,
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

    try {
      const transactionResult = await demoStore.transaction(async (tx) => {
        const current = await tx.getOrder(order.id);

        if (!current || current.version !== order.version) {
          throw new VersionConflictError(
            "order",
            order.id,
            order.version,
            current?.version ?? -1,
          );
        }

        const previousSubmissions = (
          await tx.getEvidenceByMilestoneId(milestoneId)
        ).length;
        const savedEvidence = await tx.createEvidence({
          id: `evi_${milestoneId}_${previousSubmissions + 1}_${Date.now()}`,
          orderId: order.id,
          milestoneId,
          submittedBy: user.id,
          type: "note",
          title: milestone?.title ?? "Milestone",
          description: evidenceNote ?? "",
          url: evidenceUrl,
          createdAt: now,
        });
        const savedOrder = await tx.updateOrder(result.order, order.version);

        return { evidence: savedEvidence, order: savedOrder };
      });

      evidence = transactionResult.evidence;

      return Response.json({
        order: transactionResult.order,
        auditEntry: result.auditEntry,
        evidence,
      });
    } catch (error) {
      if (error instanceof VersionConflictError) {
        return Response.json(
          {
            error:
              "The order changed while the milestone evidence was being saved. Reload the order and retry.",
            code: "ORDER_VERSION_CONFLICT",
          },
          { status: 409 },
        );
      }

      return Response.json(
        {
          error:
            "The milestone evidence and order update could not be saved together. Nothing was saved; retry the submission.",
          code: "MILESTONE_EVIDENCE_SAVE_FAILED",
        },
        { status: 500 },
      );
    }
  }

  if (eventType === "approve_milestone" && milestoneId) {
    const milestone = order.agreement?.milestones.find(
      (item) => item.id === milestoneId,
    );

    if (!milestone) {
      return Response.json(
        {
          error: `Milestone "${milestoneId}" is not on order ${order.reference}.`,
          code: "MILESTONE_NOT_FOUND",
        },
        { status: 404 },
      );
    }

    try {
      const savedOrder = await demoStore.transaction(async (tx) => {
        const current = await tx.getOrder(order.id);
        const openDispute = current
          ? (await tx.getDisputesByOrderId(current.id)).find(
              (dispute) =>
                dispute.status === "open" ||
                dispute.status === "under_review",
            )
          : null;

        if (current && openDispute) {
          throw new ReleaseAbort({
            ok: false,
            code: "DISPUTE_OPEN",
            message: `Order ${order.reference} has an open dispute, so held funds cannot be released. A reviewer must decide the dispute first.`,
          });
        }

        if (!current || current.version !== order.version) {
          throw new VersionConflictError(
            "order",
            order.id,
            order.version,
            current?.version ?? -1,
          );
        }

        const release = await paymentProvider.releaseFunds({
          orderId: order.id,
          milestoneId,
          amountKobo: milestone.amountKobo,
          store: tx,
        });

        if (!release.ok) {
          throw new ReleaseAbort(release);
        }

        return tx.updateOrder(result.order, order.version);
      });

      return Response.json({
        order: savedOrder,
        auditEntry: result.auditEntry,
        evidence,
      });
    } catch (error) {
      if (error instanceof ReleaseAbort) {
        return Response.json(
          {
            error: `Could not release ${formatCurrency(
              milestone.amountKobo,
              order.currency,
            )} for "${milestone.title}". ${error.failure.message} The milestone is still submitted, so no approval was saved. Fix the cause and retry.`,
            code: error.failure.code,
          },
          { status: releaseStatusByErrorCode[error.failure.code] },
        );
      }

      if (error instanceof VersionConflictError) {
        return Response.json(
          {
            error:
              "The order changed while this approval was being saved. Reload the order and retry.",
            code: "ORDER_VERSION_CONFLICT",
          },
          { status: 409 },
        );
      }

      return Response.json(
        {
          error: `The ${formatCurrency(
            milestone.amountKobo,
            order.currency,
          )} release for "${milestone.title}" could not be saved with the approval. No money was released; retry "Approve milestone".`,
          code: "APPROVAL_SAVE_FAILED",
        },
        { status: 500 },
      );
    }
  }

  if (eventType === "confirm_delivery") {
    let remainingHeldKobo = 0;

    try {
      const savedOrder = await demoStore.transaction(async (tx) => {
        const current = await tx.getOrder(order.id);

        if (!current || current.version !== order.version) {
          throw new VersionConflictError(
            "order",
            order.id,
            order.version,
            current?.version ?? -1,
          );
        }

        remainingHeldKobo = await getHeldKobo(order.id, tx);

        if (remainingHeldKobo > 0) {
          const release = await paymentProvider.releaseFunds({
            orderId: order.id,
            milestoneId: null,
            amountKobo: remainingHeldKobo,
            store: tx,
          });

          if (!release.ok) {
            throw new ReleaseAbort(release);
          }
        }

        const saved = await tx.updateOrder(result.order, order.version);

        await recordOrderCompleted(tx, saved, now);

        return saved;
      });

      return Response.json({
        order: savedOrder,
        auditEntry: result.auditEntry,
        evidence,
      });
    } catch (error) {
      if (error instanceof ReleaseAbort) {
        return Response.json(
          {
            error: `Could not release the remaining ${formatCurrency(
              remainingHeldKobo,
              order.currency,
            )} for order ${order.reference}. ${error.failure.message} The order was not completed and no money moved. Fix the cause and retry.`,
            code: error.failure.code,
          },
          { status: releaseStatusByErrorCode[error.failure.code] },
        );
      }

      if (error instanceof VersionConflictError) {
        return Response.json(
          {
            error:
              "The order changed while delivery confirmation was being saved. Reload the order and retry.",
            code: "ORDER_VERSION_CONFLICT",
          },
          { status: 409 },
        );
      }

      return Response.json(
        {
          error: `The remaining ${formatCurrency(
            remainingHeldKobo,
            order.currency,
          )} release and completion for order ${order.reference} could not be saved together. No money was released and the order was not completed; retry "Confirm delivery".`,
          code: "COMPLETION_SAVE_FAILED",
        },
        { status: 500 },
      );
    }
  }

  if (eventType === "cancel_order" || eventType === "decline_agreement") {
    try {
      const savedOrder = await demoStore.transaction(async (tx) => {
        const saved = await tx.updateOrder(result.order, order.version);

        await recordOrderCancelled(tx, saved, now);

        return saved;
      });

      return Response.json({
        order: savedOrder,
        auditEntry: result.auditEntry,
        evidence,
      });
    } catch (error) {
      if (error instanceof VersionConflictError) {
        return Response.json(
          {
            error:
              "The order changed while the cancellation was being saved. Reload the order and retry.",
            code: "ORDER_VERSION_CONFLICT",
          },
          { status: 409 },
        );
      }

      return Response.json(
        {
          error:
            "The cancellation and its seller trust event could not be saved together. Nothing was saved; retry the cancellation.",
          code: "CANCELLATION_SAVE_FAILED",
        },
        { status: 500 },
      );
    }
  }

  const savedOrder = await demoStore.updateOrder(result.order, order.version);

  return Response.json({
    order: savedOrder,
    auditEntry: result.auditEntry,
    evidence,
  });
}
