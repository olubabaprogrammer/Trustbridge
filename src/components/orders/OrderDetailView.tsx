"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getOrderDisputes } from "@/api/disputes";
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
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { OrderStatusTimeline } from "@/components/orders/OrderStatusTimeline";
import { OrderAvailableActionsCard } from "@/components/orders/OrderAvailableActionsCard";
import { OrderAuditLogCard } from "@/components/orders/OrderAuditLogCard";
import {
  OrderDetailError,
  OrderDetailForbidden,
  OrderDetailLoading,
  OrderDetailNotFound,
} from "@/components/orders/OrderDetailStates";
import { OrderLedgerCard } from "@/components/orders/OrderLedgerCard";
import { OrderDisputeSection } from "@/components/orders/OrderDisputeSection";
import { OrderMilestonesCard } from "@/components/orders/OrderMilestonesCard";
import { OrderPaymentCard } from "@/components/orders/OrderPaymentCard";
import { OrderSummaryCard } from "@/components/orders/OrderSummaryCard";
import {
  actionSuccessMessages,
  getMilestoneTitle,
} from "@/components/orders/orderDetailHelpers";
import type { LoadState } from "@/components/orders/orderDetailHelpers";
import { getAvailableEvents } from "@/domain/availableEvents";
import type {
  Dispute,
  EvidenceItem,
  Order,
  OrderEvent,
  OrderEventType,
  OrderPaymentLedger,
  PaymentRecord,
  PublicUser,
} from "@/types";

const disputeEventTypes = new Set<OrderEventType>([
  "open_dispute",
  "take_dispute_case",
  "resolve_dispute_release",
  "resolve_dispute_refund",
  "resolve_dispute_split",
  "withdraw_dispute",
]);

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
  const [users, setUsers] = useState<PublicUser[]>([]);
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
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [disputesError, setDisputesError] = useState<string | null>(null);
  const [disputeReloadToken, setDisputeReloadToken] = useState(0);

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
            router.replace("/login");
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
          router.replace("/login");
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
          router.replace("/login");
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

  useEffect(() => {
    let cancelled = false;

    getOrderDisputes(id)
      .then((data) => {
        if (cancelled) {
          return;
        }

        setDisputes(data);
        setDisputesError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (error instanceof ApiError && error.status === 401) {
          router.replace("/login");
          return;
        }

        setDisputes([]);
        setDisputesError(
          error instanceof Error ? error.message : "Disputes failed to load.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [id, disputeReloadToken, router]);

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

  function handleDisputesChanged() {
    setDisputeReloadToken((token) => token + 1);
    setReloadToken((token) => token + 1);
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
          router.replace("/login");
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
    return <OrderDetailLoading />;
  }

  if (loadState === "not_found") {
    return <OrderDetailNotFound />;
  }

  if (loadState === "forbidden") {
    return <OrderDetailForbidden />;
  }

  if (loadState === "error" || !order) {
    return (
      <OrderDetailError errorMessage={errorMessage} onRetry={handleRetry} />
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
        router.replace("/login");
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
  const buyerName = userNames.get(order.buyerId) ?? "Unknown buyer";
  const sellerName = userNames.get(order.sellerId) ?? "Unknown seller";
  const auditLog = [...(order.auditLog ?? [])].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  // MOVE TO BACKEND (replace with real auth in Block 10): the server must
  // re-evaluate these events and enforce the state machine on every action.
  const availableEvents = getAvailableEvents(order, {
    id: user.id,
    role: user.role,
  }).filter(
    (event) =>
      !disputeEventTypes.has(event.type) &&
      // Funding has its own button in the payment card.
      event.type !== "fund_order",
  );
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
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <header className="flex flex-col gap-6 border-b border-line pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Link
            href="/orders"
            className="inline-block text-xs font-medium text-ink-600 hover:text-ink-900"
          >
            ← Back to orders
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
              {order.title}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-xs font-medium text-ink-600">
            {order.reference}
          </p>
          <p className="max-w-2xl text-sm leading-6 text-ink-700">
            {order.description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warning">Simulated payment, no real money</Badge>
          {user.role === "buyer" ? (
            <Link
              href={`/sellers/${order.businessId}`}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              View seller profile
            </Link>
          ) : null}
          {user.role === "seller" && order.sellerId === user.id ? (
            <Link
              href="/seller/track-record"
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              My track record
            </Link>
          ) : null}
          {user.role === "reviewer" ? (
            <Link
              href={`/reviewer/sellers/${order.sellerId}/track-record`}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              Seller track record
            </Link>
          ) : null}
          {canEdit ? (
            <Link
              href={`/orders/${order.id}/edit`}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              Edit agreement
            </Link>
          ) : null}
        </div>
      </header>

      {actionMessage ? (
        <Alert variant={actionMessage.variant}>{actionMessage.text}</Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:items-start lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* First in the DOM so payment and actions lead on phones. */}
        <div className="min-w-0 space-y-6 lg:col-start-2 lg:row-start-1">
          <OrderPaymentCard
            order={order}
            orderPayment={orderPayment}
            paymentsError={paymentsError}
            fundError={fundError}
            canFund={canFund}
            fundSubmitting={fundSubmitting}
            onPaymentsRetry={handlePaymentsRetry}
            onFund={handleFund}
          />

          <OrderAvailableActionsCard
            order={order}
            user={user}
            availableEvents={availableEvents}
            pendingActionKey={pendingActionKey}
            handleAction={handleAction}
            handleRequestChanges={handleRequestChanges}
            handleSubmitMilestone={handleSubmitMilestone}
          />
        </div>

        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-1">
          <OrderSummaryCard
            order={order}
            buyerName={buyerName}
            sellerName={sellerName}
          />

          <OrderDisputeSection
            order={order}
            user={user}
            userNames={userNames}
            disputes={disputes}
            disputesError={disputesError}
            onChanged={handleDisputesChanged}
          />

          <OrderStatusTimeline status={order.status} />

          <OrderMilestonesCard
            order={order}
            user={user}
            evidence={evidence}
            ledger={ledger}
            userNames={userNames}
            evidenceDrafts={evidenceDrafts}
            changeRequestDrafts={changeRequestDrafts}
            pendingActionKey={pendingActionKey}
            canSubmitEvidence={canSubmitEvidence}
            setEvidenceDrafts={setEvidenceDrafts}
            setChangeRequestDrafts={setChangeRequestDrafts}
            handleAction={handleAction}
            handleRequestChanges={handleRequestChanges}
            handleSubmitMilestone={handleSubmitMilestone}
          />

          <OrderLedgerCard
            order={order}
            ledger={ledger}
            ledgerError={ledgerError}
            onPaymentsRetry={handlePaymentsRetry}
          />

          <OrderAuditLogCard
            order={order}
            auditLog={auditLog}
            userNames={userNames}
          />
        </div>
      </div>
    </PageContainer>
  );
}
