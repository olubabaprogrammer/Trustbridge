"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import {
  getDispute,
  takeDisputeCase,
} from "@/api/disputes";
import { getOrder } from "@/api/orders";
import { getOrderLedger } from "@/api/payments";
import { getUsers } from "@/api/users";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { DisputeAgreementCard } from "@/components/disputes/DisputeAgreementCard";
import { DisputeDecisionForm } from "@/components/disputes/DisputeDecisionForm";
import { DisputeCard } from "@/components/orders/DisputeCard";
import { OrderAuditLogCard } from "@/components/orders/OrderAuditLogCard";
import { OrderLedgerCard } from "@/components/orders/OrderLedgerCard";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { NoticePage } from "@/components/ui/NoticePage";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import {
  disputeStatusLabels,
  disputeStatusVariants,
} from "@/lib/disputeLabels";
import type {
  Dispute,
  Order,
  OrderPaymentLedger,
  PublicUser,
} from "@/types";

type LoadState = "loading" | "ready" | "not_found" | "forbidden" | "error";

export function DisputeCaseView() {
  const params = useParams<{ id: string }>();

  return (
    <RoleGuard allowedRoles={["reviewer"]}>
      <DisputeCaseContent key={params.id} id={params.id} />
    </RoleGuard>
  );
}

function DisputeCaseContent({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [dispute, setDispute] = useState<Dispute | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [ledger, setLedger] = useState<OrderPaymentLedger | null>(null);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [taking, setTaking] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getDispute(id)
      .then(async (disputeData) => {
        const [orderData, usersData, ledgerData] = await Promise.all([
          getOrder(disputeData.orderId),
          getUsers(),
          getOrderLedger(disputeData.orderId).catch((error: unknown) => {
            if (
              error instanceof ApiError &&
              (error.status === 401 || error.status === 403)
            ) {
              throw error;
            }

            return null;
          }),
        ]);

        if (cancelled) {
          return;
        }

        setDispute(disputeData);
        setOrder(orderData);
        setUsers(usersData);
        setLedger(ledgerData);
        setLedgerError(
          ledgerData ? null : "Couldn't load the payment ledger, try again.",
        );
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
          error instanceof ApiError ? error.message : "Check your connection and try again.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadToken, router]);

  async function handleTakeCase() {
    if (!dispute) {
      return;
    }

    setTaking(true);
    setActionError(null);

    try {
      await takeDisputeCase(dispute.id);
      setReloadToken((token) => token + 1);
    } catch (error: unknown) {
      setActionError(
        error instanceof ApiError
          ? error.message
          : "The case could not be taken. Try again.",
      );
    } finally {
      setTaking(false);
    }
  }

  if (!user) {
    return null;
  }

  if (loadState === "loading") {
    return (
      <PageSkeleton label="Loading dispute…" />
    );
  }

  if (loadState === "not_found" || loadState === "forbidden" || !dispute || !order) {
    return (
      <NoticePage
        title={
          loadState === "forbidden"
            ? "This dispute is private"
            : loadState === "not_found"
              ? "Dispute not found"
              : "Could not load this dispute"
        }
        actions={
          <>
            {loadState === "error" ? (
              <Button
                size="lg"
                onClick={() => {
                  setLoadState("loading");
                  setReloadToken((token) => token + 1);
                }}
              >
                Try again
              </Button>
            ) : null}
            <Link
              href="/disputes"
              className={buttonStyles({ variant: "outline", size: "lg" })}
            >
              Back to disputes
            </Link>
          </>
        }
      >
        {loadState === "forbidden"
          ? "This account cannot open it."
          : loadState === "not_found"
            ? "There is no dispute at this address. Check the link, or find it in your list."
            : (errorMessage ?? "Check your connection and try again.")}
      </NoticePage>
    );
  }

  const userNames = new Map(users.map((item) => [item.id, item.fullName]));
  const auditLog = [...(order.auditLog ?? [])].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  const heldKobo = ledger?.summary.heldKobo ?? dispute.heldAtOpeningKobo;
  const assignedToMe = dispute.assignedReviewerId === user.id;
  const assignedName = dispute.assignedReviewerId
    ? (userNames.get(dispute.assignedReviewerId) ??
      dispute.assignedReviewerId)
    : null;
  // On phones an open case leads with taking it; a taken one is read first.
  const isOpenCase = dispute.status === "open";
  const side = (
    <div className="min-w-0 space-y-6 lg:col-start-2 lg:row-start-1">
      {dispute.status === "open" ? (
        <Card className="space-y-3">
          <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
            Take this case
          </h2>
          <p className="text-sm leading-6 text-ink-700">
            Taking the case assigns it to you. Both parties can keep adding
            evidence, and you decide once the other party has responded or
            the deadline has passed.
          </p>
          <Button
            variant="primary"
            size="lg"
            onClick={() => void handleTakeCase()}
            disabled={taking}
          >
            {taking ? "Taking case…" : "Take case"}
          </Button>
        </Card>
      ) : null}

      {dispute.status === "under_review" && assignedToMe ? (
        <DisputeDecisionForm
          dispute={dispute}
          order={order}
          heldKobo={heldKobo}
          onDecided={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {dispute.status === "under_review" && !assignedToMe ? (
        <Card>
          <p className="text-base leading-6 text-ink-700">
            This case is assigned to {assignedName ?? "another reviewer"}.
            Only the assigned reviewer can decide it.
          </p>
        </Card>
      ) : null}

      {dispute.status !== "open" && dispute.status !== "under_review" ? (
        <Card>
          <p className="text-base leading-6 text-ink-700">
            This dispute is closed. Decisions are final.
          </p>
        </Card>
      ) : null}
    </div>
  );

  return (
    <PageContainer className="space-y-10 lg:space-y-14">
      <PageHeader
        title={`Dispute on ${order.reference}`}
        back={{ href: "/disputes", label: "Back to disputes" }}
        status={
          <Badge variant={disputeStatusVariants[dispute.status]}>
            {disputeStatusLabels[dispute.status]}
          </Badge>
        }
      >
        <p>
          {order.title} · Buyer{" "}
          {userNames.get(order.buyerId) ?? order.buyerId} · Seller{" "}
          {userNames.get(order.sellerId) ?? order.sellerId}
        </p>
      </PageHeader>

      {order.status === "disputed" ? (
        <Alert variant="warning" className="space-y-1">
          <p className="font-medium text-ink-900">
            Money is frozen while this dispute is decided.
          </p>
          <p className="font-normal text-ink-700">
            The simulated held funds cannot be released or refunded until you
            save a final decision. The decision and explanation are shown to
            both parties. No real money moves.
          </p>
        </Alert>
      ) : null}

      {actionError ? <Alert variant="error">{actionError}</Alert> : null}

      <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:items-start lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {isOpenCase ? side : null}
        <div className="min-w-0 space-y-12 lg:col-start-1 lg:row-start-1">
          <DisputeCard
            order={order}
            user={user}
            userNames={userNames}
            dispute={dispute}
            onChanged={() => setReloadToken((token) => token + 1)}
          />

          <DisputeAgreementCard order={order} />

          <OrderLedgerCard
            order={order}
            ledger={ledger}
            ledgerError={ledgerError}
            onPaymentsRetry={() =>
              setReloadToken((token) => token + 1)
            }
          />

          <OrderAuditLogCard
            order={order}
            auditLog={auditLog}
            userNames={userNames}
          />
        </div>

        {isOpenCase ? null : side}
      </div>
    </PageContainer>
  );
}
