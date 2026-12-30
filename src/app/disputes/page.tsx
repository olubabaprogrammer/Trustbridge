"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getDisputes } from "@/api/disputes";
import { getOrders } from "@/api/orders";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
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
          error instanceof Error ? error.message : "Disputes failed to load.",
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
      <PageContainer className="space-y-8 py-10 sm:py-14">
        <header className="space-y-2.5 border-b border-line pb-8">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
            Reviewer
          </p>
          <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
            Disputes
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-ink-600">
            Open cases come first. Take a case to review both sides, then make
            a final decision. All money is simulated.
          </p>
        </header>

        {loadState === "loading" ? (
          <Card tone="dark" className="p-6 text-sm text-ink-600" role="status">
            Loading disputes…
          </Card>
        ) : null}

        {loadState === "error" ? (
          <div
            role="alert"
            className="space-y-3 rounded-[28px] border border-danger-600 bg-danger-50 p-6 text-danger-700"
          >
            <h2 className="text-sm font-medium">Could not load disputes</h2>
            <p className="text-xs">{errorMessage}</p>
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
          </div>
        ) : null}

        {loadState === "ready" && sorted.length === 0 ? (
          <Card tone="inner" className="space-y-2">
            <h2 className="text-lg font-medium text-ink-900">
              No disputes to review
            </h2>
            <p className="text-sm text-ink-600">
              New cases appear here when a buyer or seller opens one.
            </p>
          </Card>
        ) : null}

        {loadState === "ready" && sorted.length > 0 ? (
          <ul className="divide-y divide-line border-b border-line">
            {sorted.map((dispute) => {
              const order = orderById.get(dispute.orderId);

              return (
                <li key={dispute.id}>
                  <Link
                    href={`/disputes/${dispute.id}`}
                    className="block py-5 transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:px-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={disputeStatusVariants[dispute.status]}>
                            {disputeStatusLabels[dispute.status]}
                          </Badge>
                          <h2 className="text-base font-medium text-ink-900">
                            {order?.title ?? "Order"}
                          </h2>
                        </div>
                        <p className="text-xs text-ink-600">
                          {order?.reference ?? dispute.orderId} ·{" "}
                          {disputeReasonLabels[dispute.reasonCategory]} ·{" "}
                          {formatDateTime(dispute.createdAt)}
                        </p>
                      </div>
                      <div className="sm:text-right">
                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">Held at opening</p>
                        <p className="mt-0.5 text-base font-medium text-ink-900 tabular-nums">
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
