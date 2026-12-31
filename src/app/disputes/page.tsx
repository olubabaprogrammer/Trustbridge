"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getDisputes } from "@/api/disputes";
import { getOrders } from "@/api/orders";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { OpenRowsSkeleton } from "@/components/ui/Skeleton";
import { formatCurrency, formatDateTime } from "@/lib/format";
import {
  disputeReasonLabels,
  disputeStatusLabels,
  disputeStatusVariants,
  sortDisputesForReview,
} from "@/lib/disputeLabels";
import type { Dispute, Order } from "@/types";

type LoadState = "loading" | "ready" | "error";

export default function DisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getDisputes(), getOrders()])
      .then(([disputeData, orderData]) => {
        if (cancelled) {
          return;
        }

        setDisputes(disputeData);
        setOrders(orderData);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setErrorMessage(
          error instanceof ApiError ? error.message : "Check your connection and try again.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const orderById = new Map(orders.map((order) => [order.id, order]));
  const sorted = sortDisputesForReview(disputes);

  return (
    <RoleGuard allowedRoles={["reviewer"]}>
      <PageContainer className="space-y-10 lg:space-y-14">
        <PageHeader title="Disputes">
          <p>
            Open cases come first. Take a case to review both sides, then make
            a final decision. All money is simulated.
          </p>
        </PageHeader>

        {loadState === "loading" ? (
          <OpenRowsSkeleton label="Loading disputes…" rows={3} />
        ) : null}

        {loadState === "error" ? (
          <ErrorPanel
          title="Could not load disputes"
          actions={
            <Button variant="outline" size="lg" onClick={() => {
                setLoadState("loading");
                setReloadToken((token) => token + 1);
              }}>
              Try again
            </Button>
          }
        >
          {errorMessage}
        </ErrorPanel>
        ) : null}

        {loadState === "ready" && sorted.length === 0 ? (
          <Card tone="inner" className="space-y-2">
            <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
              No disputes to review
            </h2>
            <p className="text-sm text-ink-600">
              New cases appear here when a buyer or seller opens one.
            </p>
          </Card>
        ) : null}

        {loadState === "ready" && sorted.length > 0 ? (
          <ul className="divide-y divide-line border-y border-line">
            {sorted.map((dispute) => {
              const order = orderById.get(dispute.orderId);

              return (
                <li key={dispute.id}>
                  <Link
                    href={`/disputes/${dispute.id}`}
                    className="group -mx-3 block rounded-[20px] px-3 py-6 transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h2 className="text-lg font-medium tracking-[-0.02em] text-ink-900 [overflow-wrap:anywhere]">
                            {order?.title ?? "Order"}
                          </h2>
                          <Badge variant={disputeStatusVariants[dispute.status]}>
                            {disputeStatusLabels[dispute.status]}
                          </Badge>
                        </div>
                        <p className="text-sm text-ink-600">
                          {order?.reference ?? dispute.orderId} ·{" "}
                          {disputeReasonLabels[dispute.reasonCategory]} ·{" "}
                          {formatDateTime(dispute.createdAt)}
                        </p>
                      </div>
                      <div className="sm:text-right">
                        <p className="text-sm text-ink-600">Held at opening</p>
                        <p className="text-lg font-medium tracking-[-0.02em] text-ink-900 tabular-nums">
                          {formatCurrency(
                            dispute.heldAtOpeningKobo,
                            order?.currency ?? "NGN",
                          )}
                        </p>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </PageContainer>
    </RoleGuard>
  );
}
