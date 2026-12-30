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
import { PageContainer } from "@/components/ui/PageContainer";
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
          error instanceof Error ? error.message : "Something went wrong.",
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
        error instanceof Error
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
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <Card className="text-sm text-ink-700" role="status">
          Loading dispute…
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "not_found" || loadState === "forbidden" || !dispute || !order) {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <Card className="space-y-3">
          <h1 className="text-xl font-medium text-ink-900">
            {loadState === "forbidden"
              ? "Not allowed"
              : loadState === "not_found"
                ? "Dispute not found"
                : "Could not load this dispute"}
          </h1>
          <p className="text-sm text-ink-700">
            {loadState === "forbidden"
              ? "This dispute is not visible to your demo role."
              : loadState === "not_found"
                ? "That dispute does not exist in the demo data."
                : (errorMessage ?? "Try again.")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/disputes"
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              Back to disputes
            </Link>
            {loadState === "error" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setLoadState("loading");
                  setReloadToken((token) => token + 1);
                }}
              >
                Try again
              </Button>
            ) : null}
          </div>
        </Card>
      </PageContainer>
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

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <header className="space-y-2.5 border-b border-line pb-8">
        <Link
          href="/disputes"
          className="inline-block text-xs font-medium text-ink-600 hover:text-ink-900"
        >
          ← Back to disputes
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
            Dispute on {order.reference}
          </h1>
          <Badge variant={disputeStatusVariants[dispute.status]}>
            {disputeStatusLabels[dispute.status]}
          </Badge>
        </div>
        <p className="text-sm text-ink-700">
          {order.title} · Buyer{" "}
          {userNames.get(order.buyerId) ?? order.buyerId} · Seller{" "}
          {userNames.get(order.sellerId) ?? order.sellerId}
        </p>
      </header>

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

      <div className="grid grid-cols-1 gap-6 lg:items-start lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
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

        <div className="min-w-0 space-y-6">
          {dispute.status === "open" ? (
            <Card className="space-y-3">
              <h2 className="text-lg font-medium text-ink-900">
                Take this case
              </h2>
              <p className="text-sm leading-6 text-ink-700">
                Taking the case assigns it to you. Both parties can keep adding
                evidence, and you decide once the other party has responded or
                the deadline has passed.
              </p>
              <Button
                variant="primary"
                size="sm"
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
              <p className="text-sm text-ink-700">
                This case is assigned to {assignedName ?? "another reviewer"}.
                Only the assigned reviewer can decide it.
              </p>
            </Card>
          ) : null}

          {dispute.status !== "open" && dispute.status !== "under_review" ? (
            <Card>
              <p className="text-sm text-ink-700">
                This dispute is closed. Decisions are final.
              </p>
            </Card>
          ) : null}
        </div>
      </div>
    </PageContainer>
  );
}
