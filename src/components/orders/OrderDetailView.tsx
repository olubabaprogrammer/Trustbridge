"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { applyOrderAction, getEvidenceByOrderId, getOrder } from "@/api/orders";
import {
  createOrderPayment,
  getOrderLedger,
  getPaymentsByOrderId,
} from "@/api/payments";
import { getUsers } from "@/api/users";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import {
  Button,
  buttonStyles,
  type ButtonVariant,
} from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { MilestoneStatusBadge } from "@/components/ui/MilestoneStatusBadge";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { PageContainer } from "@/components/ui/PageContainer";
import { Textarea } from "@/components/ui/Textarea";
import { OrderStatusTimeline } from "@/components/orders/OrderStatusTimeline";
import { getAvailableEvents } from "@/domain/availableEvents";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { orderEventLabels } from "@/lib/orderLabels";
import type {
  EvidenceItem,
  Order,
  OrderEvent,
  OrderEventType,
  OrderPaymentLedger,
  OrderStatus,
  PaymentLedgerEntryType,
  PaymentRecord,
  User,
  UserRole,
} from "@/types";

type LoadState = "loading" | "ready" | "not_found" | "forbidden" | "error";

const roleLabels: Record<UserRole, string> = {
  buyer: "Buyer",
  seller: "Seller",
  reviewer: "Reviewer",
};

const paymentStatuses: Record<
  OrderStatus,
  { label: string; detail: string; variant: BadgeVariant }
> = {
  draft: {
    label: "Not funded",
    detail: "No simulated funds have moved yet.",
    variant: "neutral",
  },
  awaiting_acceptance: {
    label: "Not funded",
    detail: "The agreement is waiting for the buyer to accept it.",
    variant: "neutral",
  },
  awaiting_funding: {
    label: "Not funded",
    detail: "The agreement is accepted; simulated funding is the next step.",
    variant: "warning",
  },
  in_progress: {
    label: "Simulated funds held",
    detail:
      "The demo shows the funded amount held while milestones are worked on.",
    variant: "warning",
  },
  awaiting_delivery: {
    label: "Simulated funds held",
    detail:
      "All milestones are approved; the buyer confirms delivery next.",
    variant: "warning",
  },
  completed: {
    label: "Simulated release completed",
    detail: "The demo shows milestone funds released to the seller.",
    variant: "success",
  },
  disputed: {
    label: "Simulated funds on hold",
    detail: "A dispute is open, so simulated funds remain held.",
    variant: "danger",
  },
  cancelled: {
    label: "Cancelled",
    detail:
      "No real money moved. Any refund would be simulated in a later block.",
    variant: "neutral",
  },
};

const enabledActionTypes = new Set<OrderEventType>([
  "send_agreement",
  "accept_agreement",
  "decline_agreement",
  "cancel_order",
  "submit_milestone",
  "approve_milestone",
  "request_milestone_changes",
  "mark_delivered",
  "confirm_delivery",
]);

const actionSuccessMessages: Partial<Record<OrderEventType, string>> = {
  send_agreement: "Agreement sent to the buyer.",
  accept_agreement:
    "Agreement accepted. The order is now awaiting simulated funding.",
  decline_agreement: "Agreement declined. The order is cancelled.",
  cancel_order: "Order cancelled.",
  submit_milestone: "Milestone submitted with evidence.",
  approve_milestone:
    "Milestone approved. The simulated release for this milestone is complete.",
  request_milestone_changes: "Change request sent to the seller.",
  mark_delivered:
    "Order marked delivered. The buyer can now confirm delivery.",
  confirm_delivery:
    "Delivery confirmed. The order is complete and any remaining held balance was released.",
};

function actionVariant(type: OrderEventType): ButtonVariant {
  if (
    type === "send_agreement" ||
    type === "accept_agreement" ||
    type === "submit_milestone" ||
    type === "approve_milestone" ||
    type === "mark_delivered" ||
    type === "confirm_delivery"
  ) {
    return "primary";
  }

  if (type === "cancel_order") {
    return "danger";
  }

  return "outline";
}

const paymentStatusLabels: Record<string, string> = {
  pending: "Pending",
  succeeded: "Succeeded",
  failed: "Failed",
};

const ledgerTypeLabels: Record<PaymentLedgerEntryType, string> = {
  funded: "Funded",
  released: "Released",
  refunded: "Refunded",
};

const eventAvailabilityLabels: Partial<Record<OrderEventType, string>> = {
  start_milestone: "Not enabled yet",
  open_dispute: "Coming in Block 7",
  resolve_dispute_release: "Coming in Block 7",
  resolve_dispute_refund: "Coming in Block 7",
};

function eventAvailabilityLabel(type: OrderEventType): string {
  return eventAvailabilityLabels[type] ?? "Coming later";
}

function getDeadline(order: Order): string | null {
  if (order.agreement?.deliveryDeadline) {
    return order.agreement.deliveryDeadline;
  }

  const milestones = order.agreement?.milestones ?? [];

  if (milestones.length === 0) {
    return null;
  }

  return milestones.reduce(
    (latest, milestone) =>
      milestone.dueDate > latest ? milestone.dueDate : latest,
    milestones[0].dueDate,
  );
}

function getMilestoneTitle(
  order: Order,
  milestoneId: string | null,
): string | null {
  if (!milestoneId) {
    return null;
  }

  return (
    order.agreement?.milestones.find(
      (milestone) => milestone.id === milestoneId,
    )?.title ?? null
  );
}

function getEvidenceForMilestone(
  evidence: EvidenceItem[],
  milestoneId: string,
): EvidenceItem[] {
  return evidence
    .filter((item) => item.milestoneId === milestoneId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

type ChangeRequest = {
  reason: string;
  actorId: string;
  createdAt: string;
};

function getChangeRequests(order: Order, milestoneId: string): ChangeRequest[] {
  return [...(order.auditLog ?? [])]
    .filter(
      (entry) =>
        entry.event === "request_milestone_changes" &&
        entry.milestoneId === milestoneId,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((entry) => ({
      reason: entry.reason ?? entry.description,
      actorId: entry.actorId,
      createdAt: entry.createdAt,
    }));
}

export function OrderDetailView() {
  const params = useParams<{ id: string }>();

  return (
    <RoleGuard allowedRoles={["buyer", "seller", "reviewer"]}>
      <OrderDetailContent key={params.id} id={params.id} />
    </RoleGuard>
  );
}

function OrderDetailContent({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [order, setOrder] = useState<Order | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [actionMessage, setActionMessage] = useState<{
    variant: "success" | "error";
    text: string;
  } | null>(null);
  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);
  const [orderPayment, setOrderPayment] = useState<PaymentRecord | null>(null);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [ledger, setLedger] = useState<OrderPaymentLedger | null>(null);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [relatedReloadToken, setRelatedReloadToken] = useState(0);
  const [fundSubmitting, setFundSubmitting] = useState(false);
  const [fundError, setFundError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [evidenceDrafts, setEvidenceDrafts] = useState<
    Record<string, { note: string; url: string }>
  >({});
  const [changeRequestDrafts, setChangeRequestDrafts] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    let cancelled = false;

    getOrder(id)
      .then((orderData) => {
        if (cancelled) {
          return;
        }

        setOrder(orderData);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (error instanceof ApiError) {
          if (error.status === 401) {
            router.replace("/demo-login");
            return;
          }

          if (error.status === 404) {
            setLoadState("not_found");
            return;
          }

          if (error.status === 403) {
            setLoadState("forbidden");
            return;
          }
        }

        setErrorMessage(
          error instanceof Error ? error.message : "Something went wrong.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadToken, router]);

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([
      getUsers(),
      getPaymentsByOrderId(id),
      getEvidenceByOrderId(id),
      getOrderLedger(id),
    ]).then(([usersResult, paymentsResult, evidenceResult, ledgerResult]) => {
      if (cancelled) {
        return;
      }

      if (usersResult.status === "fulfilled") {
        setUsers(usersResult.value);
      }

      if (paymentsResult.status === "fulfilled") {
        setOrderPayment(paymentsResult.value[0] ?? null);
        setPaymentsError(null);
      } else {
        if (
          paymentsResult.reason instanceof ApiError &&
          paymentsResult.reason.status === 401
        ) {
          router.replace("/demo-login");
          return;
        }

        setOrderPayment(null);
        setPaymentsError("Couldn't load payments, try again.");
      }

      if (evidenceResult.status === "fulfilled") {
        setEvidence(evidenceResult.value);
      }

      if (ledgerResult.status === "fulfilled") {
        setLedger(ledgerResult.value);
        setLedgerError(null);
      } else {
        if (
          ledgerResult.reason instanceof ApiError &&
          ledgerResult.reason.status === 401
        ) {
          router.replace("/demo-login");
          return;
        }

        setLedger(null);
        setLedgerError("Couldn't load the payment ledger, try again.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [id, relatedReloadToken, router]);

  function handleRetry() {
    setLoadState("loading");
    setErrorMessage(null);
    setReloadToken((token) => token + 1);
  }

  function handlePaymentsRetry() {
    setPaymentsError(null);
    setLedgerError(null);
    setRelatedReloadToken((token) => token + 1);
  }

  async function handleAction(event: OrderEvent) {
    if (!order) {
      return;
    }

    const actionKey = `${event.type}:${event.milestoneId ?? "order"}`;
    setPendingActionKey(actionKey);
    setActionMessage(null);

    try {
      const response = await applyOrderAction(order.id, {
        type: event.type,
        milestoneId: event.milestoneId,
        reason: event.reason,
      });

      setOrder(response.order);
      setActionMessage({
        variant: "success",
        text: actionSuccessMessages[event.type] ?? "Action completed.",
      });

      if (
        event.type === "approve_milestone" ||
        event.type === "confirm_delivery"
      ) {
        setRelatedReloadToken((token) => token + 1);
      }
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          router.replace("/demo-login");
          return;
        }

        setActionMessage({ variant: "error", text: error.message });
        return;
      }

      setActionMessage({
        variant: "error",
        text: "Something went wrong. Please try again.",
      });
    } finally {
      setPendingActionKey(null);
    }
  }

  if (!user) {
    return null;
  }

  if (loadState === "loading") {
    return (
      <PageContainer width="narrow">
        <Card className="text-sm text-ink-700" role="status">
          Loading order from the API…
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "not_found") {
    return (
      <PageContainer width="narrow">
        <Card className="space-y-4">
          <Badge variant="danger">404</Badge>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-ink-900">
              Order not found
            </h1>
            <p className="text-sm leading-6 text-ink-700">
              That order does not exist in the demo data. Check the link or
              return to the order list.
            </p>
          </div>
          <Link
            href="/orders"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Back to orders
          </Link>
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "forbidden") {
    return (
      <PageContainer width="narrow">
        <Card className="space-y-4">
          <Badge variant="danger">403</Badge>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-ink-900">
              Not allowed
            </h1>
            <p className="text-sm leading-6 text-ink-700">
              This order belongs to another buyer or seller, so your demo role
              cannot view it. Switch demo users if you want to explore a
              different role.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/demo-login"
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              Switch user
            </Link>
            <Link href="/orders" className={buttonStyles({ size: "sm" })}>
              Back to orders
            </Link>
          </div>
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "error" || !order) {
    return (
      <PageContainer width="narrow">
        <Card className="space-y-3 border-danger-600/30">
          <div>
            <h1 className="text-xl font-semibold text-ink-900">
              Could not load this order
            </h1>
            <p className="mt-1 text-sm text-ink-700">{errorMessage}</p>
          </div>
          <Button variant="outline" onClick={handleRetry}>
            Try again
          </Button>
        </Card>
      </PageContainer>
    );
  }

  async function handleFund() {
    if (!order) {
      return;
    }

    setFundSubmitting(true);
    setFundError(null);

    try {
      const payment = await createOrderPayment(order.id);
      router.push(`/checkout/${payment.id}`);
    } catch (error: unknown) {
      setFundError(
        error instanceof Error ? error.message : "Could not create the checkout.",
      );
    } finally {
      setFundSubmitting(false);
    }
  }

  async function handleSubmitMilestone(milestoneId: string) {
    if (!order) {
      return;
    }

    const draft = evidenceDrafts[milestoneId] ?? { note: "", url: "" };
    const note = draft.note.trim();
    const url = draft.url.trim();

    if (note.length === 0) {
      setActionMessage({
        variant: "error",
        text: "Milestone evidence requires a note before submitting.",
      });
      return;
    }

    setPendingActionKey(milestoneId);
    setActionMessage(null);

    try {
      const response = await applyOrderAction(order.id, {
        type: "submit_milestone",
        milestoneId,
        evidence: { note, url: url || undefined },
      });

      setOrder(response.order);
      setEvidence((current) =>
        response.evidence
          ? [
              ...current.filter((item) => item.milestoneId !== milestoneId),
              response.evidence as EvidenceItem,
            ]
          : current,
      );
      setActionMessage({
        variant: "success",
        text:
          actionSuccessMessages.submit_milestone ??
          "Milestone submitted with evidence.",
      });
    } catch (error: unknown) {
      setActionMessage({
        variant: "error",
        text:
          error instanceof ApiError
            ? error.message
            : "Could not submit milestone evidence. Please try again.",
      });
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleRequestChanges(milestoneId: string) {
    if (!order) {
      return;
    }

    const title = getMilestoneTitle(order, milestoneId) ?? "this milestone";
    const reason = (changeRequestDrafts[milestoneId] ?? "").trim();

    if (reason.length === 0) {
      setActionMessage({
        variant: "error",
        text: `Add a reason before requesting changes to "${title}". The reason must be 1–2000 characters.`,
      });
      return;
    }

    if (reason.length > 2000) {
      setActionMessage({
        variant: "error",
        text: `Shorten the reason for "${title}" to 2000 characters or fewer; this one is ${reason.length}.`,
      });
      return;
    }

    setPendingActionKey(`request_milestone_changes:${milestoneId}`);
    setActionMessage(null);

    try {
      const response = await applyOrderAction(order.id, {
        type: "request_milestone_changes",
        milestoneId,
        reason,
      });

      setOrder(response.order);
      setChangeRequestDrafts((current) => {
        const next = { ...current };
        delete next[milestoneId];
        return next;
      });
      setActionMessage({
        variant: "success",
        text:
          actionSuccessMessages.request_milestone_changes ??
          "Change request sent to the seller.",
      });
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/demo-login");
        return;
      }

      setActionMessage({
        variant: "error",
        text:
          error instanceof ApiError
            ? error.message
            : "Could not request changes. Please try again.",
      });
    } finally {
      setPendingActionKey(null);
    }
  }

  const userNames = new Map(users.map((item) => [item.id, item.fullName]));
  const milestones = order.agreement?.milestones ?? [];
  const buyerName = userNames.get(order.buyerId) ?? "Unknown buyer";
  const sellerName = userNames.get(order.sellerId) ?? "Unknown seller";
  const deadline = getDeadline(order);
  const paymentStatus = paymentStatuses[order.status];
  const auditLog = [...(order.auditLog ?? [])].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  // MOVE TO BACKEND (replace with real auth in Block 10): the server must
  // re-evaluate these events and enforce the state machine on every action.
  const availableEvents = getAvailableEvents(order, {
    id: user.id,
    role: user.role,
  });
  const canEdit =
    user.role === "seller" &&
    order.sellerId === user.id &&
    order.status === "draft";
  const canFund =
    user.role === "buyer" &&
    order.buyerId === user.id &&
    order.status === "awaiting_funding";

  const canSubmitEvidence =
    user.role === "seller" &&
    order.sellerId === user.id &&
    order.status === "in_progress";

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/orders"
            className="text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            Back to orders
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
              {order.title}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="font-mono text-xs font-medium text-ink-500">
            {order.reference}
          </p>
          <p className="max-w-2xl text-sm leading-6 text-ink-700">
            {order.description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warning">Simulated payment, no real money</Badge>
          {canEdit ? (
            <Link
              href={`/orders/${order.id}/edit`}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              Edit agreement
            </Link>
          ) : null}
        </div>
      </div>

      {actionMessage ? (
        <Alert variant={actionMessage.variant}>{actionMessage.text}</Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="space-y-4">
            <h2 className="text-lg font-semibold text-ink-900">Summary</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-500">Buyer</dt>
                <dd className="mt-0.5 text-sm font-medium text-ink-900">
                  {buyerName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Seller</dt>
                <dd className="mt-0.5 text-sm font-medium text-ink-900">
                  {sellerName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Total</dt>
                <dd className="mt-0.5 text-sm font-medium text-ink-900">
                  {formatCurrency(order.totalAmountKobo, order.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Quantity</dt>
                <dd className="mt-0.5 text-sm font-medium text-ink-900">
                  {order.quantity}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Deadline</dt>
                <dd className="mt-0.5 text-sm font-medium text-ink-900">
                  {deadline ? formatDate(deadline) : "No milestones yet"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-ink-500">Items</dt>
                <dd className="mt-0.5 text-sm text-ink-700">
                  {order.quantity} × {order.title}. {order.description}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-ink-500">Acceptance criteria</dt>
                <dd className="mt-0.5 text-sm text-ink-700">
                  {order.agreement?.acceptanceCriteria ??
                    "No agreement has been created yet."}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-ink-500">Cancellation terms</dt>
                <dd className="mt-0.5 text-sm text-ink-700">
                  {order.agreement?.cancellationTerms ??
                    "No cancellation terms yet."}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-ink-500">Refund terms</dt>
                <dd className="mt-0.5 text-sm text-ink-700">
                  {order.agreement?.refundTerms ?? "No refund terms yet."}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Created</dt>
                <dd className="mt-0.5 text-sm text-ink-700">
                  {formatDate(order.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Last updated</dt>
                <dd className="mt-0.5 text-sm text-ink-700">
                  {formatDate(order.updatedAt)}
                </dd>
              </div>
            </dl>
          </Card>

          <OrderStatusTimeline status={order.status} />

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink-900">
                Milestones
              </h2>
              <Badge variant="neutral">{milestones.length}</Badge>
            </div>

            {milestones.length === 0 ? (
              <p className="text-sm text-ink-700">No milestones yet.</p>
            ) : (
              <ol className="space-y-4">
                {milestones.map((milestone) => {
                  const milestoneEvidence = getEvidenceForMilestone(
                    evidence,
                    milestone.id,
                  );
                  const changeRequests = getChangeRequests(
                    order,
                    milestone.id,
                  );
                  const latestChangeRequest = changeRequests.at(-1);
                  const milestoneRelease = ledger?.entries.find(
                    (entry) =>
                      entry.type === "released" &&
                      entry.milestoneId === milestone.id,
                  );
                  const canReviewMilestone =
                    user.role === "buyer" &&
                    order.buyerId === user.id &&
                    order.status === "in_progress" &&
                    milestone.status === "submitted";

                  return (
                    <li
                      key={milestone.id}
                      className="rounded-lg border border-line p-4"
                    >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-ink-500">
                          Milestone {milestone.position}
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-ink-900">
                          {milestone.title}
                        </h3>
                      </div>
                      <MilestoneStatusBadge status={milestone.status} />
                    </div>
                    {milestone.description ? (
                      <p className="mt-2 text-sm leading-6 text-ink-700">
                        {milestone.description}
                      </p>
                    ) : null}
                    <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-xs text-ink-500">Amount</dt>
                        <dd className="mt-0.5 font-medium text-ink-900">
                          {formatCurrency(milestone.amountKobo, order.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-500">Due</dt>
                        <dd className="mt-0.5 text-ink-700">
                          {formatDate(milestone.dueDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-500">Submitted</dt>
                        <dd className="mt-0.5 text-ink-700">
                          {milestone.submittedAt
                            ? formatDate(milestone.submittedAt)
                            : "Not yet"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-500">Approved</dt>
                        <dd className="mt-0.5 text-ink-700">
                          {milestone.approvedAt
                            ? formatDate(milestone.approvedAt)
                            : "Not yet"}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-xs text-ink-500">Release</span>
                      {ledger ? (
                        milestoneRelease ? (
                          <>
                            <Badge variant="success">
                              Released{" "}
                              {formatCurrency(
                                milestoneRelease.amountKobo,
                                order.currency,
                              )}
                            </Badge>
                            <span className="text-xs text-ink-500">
                              {formatDateTime(milestoneRelease.createdAt)}
                            </span>
                          </>
                        ) : (
                          <Badge variant="neutral">Not released</Badge>
                        )
                      ) : (
                        <span className="text-xs text-ink-500">
                          Release status unavailable.
                        </span>
                      )}
                    </div>
                    {latestChangeRequest ? (
                      <Alert variant="warning" className="mt-3 space-y-1">
                        <p className="font-semibold text-ink-900">
                          Changes requested for &quot;{milestone.title}&quot;
                        </p>
                        <p className="font-normal text-ink-700">
                          &quot;{latestChangeRequest.reason}&quot;
                        </p>
                        <p className="text-xs font-normal text-ink-600">
                          {userNames.get(latestChangeRequest.actorId) ??
                            "Buyer"}{" "}
                          · {formatDateTime(latestChangeRequest.createdAt)} ·
                          Change request {changeRequests.length} of 3
                        </p>
                      </Alert>
                    ) : null}
                    {milestoneEvidence.length > 0 ? (
                      <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
                        <p className="text-xs font-medium text-ink-500">
                          Evidence
                        </p>
                        <ol className="space-y-3">
                          {milestoneEvidence.map((item, index) => (
                            <li
                              key={item.id}
                              className="rounded-md border border-line bg-canvas/40 p-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-ink-700">
                                  Submission {index + 1}
                                </p>
                                <p className="text-xs text-ink-500">
                                  {formatDateTime(item.createdAt)}
                                </p>
                              </div>
                              <p className="mt-1 text-sm leading-6 text-ink-700">
                                {item.description}
                              </p>
                              {item.url ? (
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
                                >
                                  {item.url}
                                </a>
                              ) : null}
                            </li>
                          ))}
                        </ol>
                        <p className="text-xs leading-5 text-ink-500">
                          Evidence is a claim by the seller, not proof.
                        </p>
                      </div>
                    ) : milestone.status === "submitted" ? (
                      <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
                        <p className="text-xs font-medium text-ink-500">
                          Evidence
                        </p>
                        <p className="text-sm text-ink-700">
                          Evidence submitted for this milestone.
                        </p>
                        <p className="text-xs leading-5 text-ink-500">
                          Evidence is a claim by the seller, not proof.
                        </p>
                      </div>
                    ) : null}
                    {canReviewMilestone ? (
                      <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
                        <p className="text-xs font-medium text-ink-500">
                          Buyer review
                        </p>
                        <Textarea
                          label="Reason for changes"
                          hint="Required only if you request changes. 1–2000 characters."
                          value={changeRequestDrafts[milestone.id] ?? ""}
                          onChange={(event) =>
                            setChangeRequestDrafts((current) => ({
                              ...current,
                              [milestone.id]: event.target.value,
                            }))
                          }
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              void handleAction({
                                type: "approve_milestone",
                                milestoneId: milestone.id,
                              })
                            }
                            disabled={pendingActionKey !== null}
                          >
                            {pendingActionKey ===
                            `approve_milestone:${milestone.id}`
                              ? "Approving…"
                              : "Approve milestone"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRequestChanges(milestone.id)}
                            disabled={pendingActionKey !== null}
                          >
                            {pendingActionKey ===
                            `request_milestone_changes:${milestone.id}`
                              ? "Requesting…"
                              : "Request changes"}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    {canSubmitEvidence &&
                    (milestone.status === "pending" ||
                      milestone.status === "in_progress") ? (
                      <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
                        <p className="text-xs font-medium text-ink-500">
                          Submit evidence
                        </p>
                        <Textarea
                          label="Evidence note"
                          hint="Required. Describe the delivered work."
                          value={evidenceDrafts[milestone.id]?.note ?? ""}
                          onChange={(event) =>
                            setEvidenceDrafts((current) => ({
                              ...current,
                              [milestone.id]: {
                                note: event.target.value,
                                url: current[milestone.id]?.url ?? "",
                              },
                            }))
                          }
                        />
                        <Input
                          label="Evidence link"
                          hint="Optional. A link such as a photo or document."
                          value={evidenceDrafts[milestone.id]?.url ?? ""}
                          onChange={(event) =>
                            setEvidenceDrafts((current) => ({
                              ...current,
                              [milestone.id]: {
                                note: current[milestone.id]?.note ?? "",
                                url: event.target.value,
                              },
                            }))
                          }
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleSubmitMilestone(milestone.id)}
                          disabled={pendingActionKey !== null}
                        >
                          {pendingActionKey === milestone.id
                            ? "Submitting…"
                            : "Submit milestone"}
                        </Button>
                      </div>
                    ) : null}
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink-900">
                Audit log
              </h2>
              <Badge variant="neutral">{auditLog.length} entries</Badge>
            </div>

            {auditLog.length === 0 ? (
              <p className="text-sm text-ink-700">No audit entries yet.</p>
            ) : (
              <ol className="space-y-5 border-l border-line pl-5">
                {auditLog.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 -left-[1.6rem] h-2.5 w-2.5 rounded-full border-2 border-surface bg-brand-600"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-ink-900">
                        {entry.description}
                      </p>
                      <Badge variant="neutral">
                        {roleLabels[entry.actorRole]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {userNames.get(entry.actorId) ?? entry.actorId} ·{" "}
                      {formatDateTime(entry.createdAt)}
                      {entry.milestoneId
                        ? ` · ${getMilestoneTitle(order, entry.milestoneId) ?? entry.milestoneId}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink-900">Payment</h2>
              <Badge
                variant={
                  orderPayment
                    ? orderPayment.status === "failed"
                      ? "danger"
                      : "warning"
                    : paymentStatus.variant
                }
              >
                {orderPayment
                  ? paymentStatusLabels[orderPayment.status] ?? orderPayment.status
                  : paymentStatus.label}
              </Badge>
            </div>
            <p className="text-sm leading-6 text-ink-700">
              {orderPayment
                ? `Payment status: ${paymentStatusLabels[orderPayment.status] ?? orderPayment.status}.`
                : paymentStatus.detail}
            </p>
            {paymentsError ? (
              <div
                className="space-y-2 rounded-lg border border-danger-600/20 bg-danger-50 px-3 py-2"
                role="alert"
              >
                <p className="text-xs font-medium text-danger-700">
                  {paymentsError}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePaymentsRetry}
                >
                  Try again
                </Button>
              </div>
            ) : null}
            {fundError ? <Alert variant="error">{fundError}</Alert> : null}
            {canFund ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleFund}
                disabled={fundSubmitting}
              >
                {fundSubmitting ? "Creating checkout…" : "Fund order"}
              </Button>
            ) : null}
            <p className="rounded-lg border border-warning-600/20 bg-warning-50 px-3 py-2 text-xs font-medium text-warning-700">
              Simulated payment, no real money.
            </p>
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink-900">
                Payment ledger
              </h2>
              <Badge variant="warning">Simulated</Badge>
            </div>

            {ledgerError ? (
              <div
                className="space-y-2 rounded-lg border border-danger-600/20 bg-danger-50 px-3 py-2"
                role="alert"
              >
                <p className="text-xs font-medium text-danger-700">
                  {ledgerError}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePaymentsRetry}
                >
                  Try again
                </Button>
              </div>
            ) : null}

            {ledger ? (
              <>
                <dl className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-ink-500">Held</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink-900">
                      {formatCurrency(ledger.summary.heldKobo, order.currency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Released</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink-900">
                      {formatCurrency(
                        ledger.summary.releasedKobo,
                        order.currency,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Refunded</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink-900">
                      {formatCurrency(
                        ledger.summary.refundedKobo,
                        order.currency,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Funded</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink-900">
                      {formatCurrency(ledger.summary.fundedKobo, order.currency)}
                    </dd>
                  </div>
                </dl>

                {ledger.entries.length === 0 ? (
                  <p className="text-sm text-ink-700">
                    No ledger entries yet. Funding will add the first entry.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[28rem] text-left text-sm">
                      <thead>
                        <tr className="border-b border-line text-xs text-ink-500">
                          <th className="pb-2 pr-3 font-medium">Date</th>
                          <th className="pb-2 pr-3 font-medium">Type</th>
                          <th className="pb-2 pr-3 font-medium">Milestone</th>
                          <th className="pb-2 text-right font-medium">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledger.entries.map((entry) => (
                          <tr
                            key={entry.id}
                            className="border-b border-line last:border-0"
                          >
                            <td className="py-2 pr-3 text-xs text-ink-500">
                              {formatDateTime(entry.createdAt)}
                            </td>
                            <td className="py-2 pr-3 font-medium text-ink-900">
                              {ledgerTypeLabels[entry.type]}
                            </td>
                            <td className="py-2 pr-3 text-ink-700">
                              {entry.milestoneId
                                ? getMilestoneTitle(order, entry.milestoneId) ??
                                  entry.milestoneId
                                : "Order balance"}
                            </td>
                            <td className="py-2 text-right font-medium text-ink-900">
                              {formatCurrency(
                                entry.amountKobo,
                                order.currency,
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : !ledgerError ? (
              <p className="text-sm text-ink-700" role="status">
                Loading ledger…
              </p>
            ) : null}

            <p className="rounded-lg border border-warning-600/20 bg-warning-50 px-3 py-2 text-xs font-medium text-warning-700">
              Simulated payment, no real money.
            </p>
          </Card>

          <Card className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-ink-900">
                Available actions
              </h2>
              <p className="mt-1 text-xs text-ink-500">
                For the {roleLabels[user.role].toLowerCase()} demo role ·
                checked on the server
              </p>
            </div>

            {availableEvents.length === 0 ? (
              <p className="text-sm text-ink-700">
                No actions available for you right now.
              </p>
            ) : (
              <ul className="space-y-2">
                {availableEvents.map((event) => {
                  const eventKey = `${event.type}:${event.milestoneId ?? "order"}`;
                  const isAvailable = enabledActionTypes.has(event.type);
                  const isPending = pendingActionKey === eventKey;
                  const isBusy = pendingActionKey !== null;
                  const milestoneTitle = getMilestoneTitle(
                    order,
                    event.milestoneId ?? null,
                  );
                  const label = milestoneTitle
                    ? `${orderEventLabels[event.type]}: ${milestoneTitle}`
                    : orderEventLabels[event.type];

                  return (
                    <li key={eventKey}>
                      <Button
                        variant={
                          isAvailable ? actionVariant(event.type) : "outline"
                        }
                        size="sm"
                        className="w-full justify-between gap-3"
                        disabled={!isAvailable || isBusy}
                        onClick={() => {
                          if (event.type === "submit_milestone") {
                            handleSubmitMilestone(event.milestoneId ?? "");
                            return;
                          }

                          if (event.type === "request_milestone_changes") {
                            handleRequestChanges(event.milestoneId ?? "");
                            return;
                          }

                          void handleAction(event);
                        }}
                      >
                        <span className="text-left">
                          {isPending ? "Working…" : label}
                        </span>
                        {!isAvailable ? (
                          <span className="shrink-0 text-[11px] font-normal text-ink-500">
                            {eventAvailabilityLabel(event.type)}
                          </span>
                        ) : null}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="border-t border-line pt-3 text-xs leading-5 text-ink-500">
              Milestone approval, change requests, delivery and completion are
              enabled. Every action is re-checked by the server against the
              state machine. Disputes arrive in Block 7.
            </p>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
