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
      <PageContainer className="space-y-6 py-10 sm:py-16">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-bubbledot text-3xl tracking-tight text-white sm:text-4xl">
              Disputes
            </h1>
            <Badge variant="neutral">Reviewer only</Badge>
          </div>
          <p className="max-w-2xl text-sm leading-6 text-white/60">
            Open cases come first. Take a case to review both sides, then make
            a final decision. All money is simulated.
          </p>
        </div>

        {loadState === "loading" ? (
          <Card tone="dark" className="p-6 text-sm text-white/60" role="status">
            Loading disputes…
          </Card>
        ) : null}

        {loadState === "error" ? (
          <Card tone="dark" className="space-y-3 border-red-500/30 p-6">
            <p className="text-sm text-red-300">
              Could not load disputes: {errorMessage} Try again.
            </p>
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
          </Card>
        ) : null}

        {loadState === "ready" && sorted.length === 0 ? (
          <Card tone="dark" className="p-6">
            <p className="text-sm text-white/60">
              There are no disputes to review right now.
            </p>
          </Card>
        ) : null}

        {loadState === "ready" && sorted.length > 0 ? (
          <ul className="space-y-3">
            {sorted.map((dispute) => {
              const order = orderById.get(dispute.orderId);

              return (
                <li key={dispute.id}>
                  <Link
                    href={`/disputes/${dispute.id}`}
                    className="block rounded-2xl border border-white/10 bg-[#0a0a0a]/90 p-5 transition hover:border-[#F64302]/40 hover:bg-white/[0.04]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={disputeStatusVariants[dispute.status]}>
                            {disputeStatusLabels[dispute.status]}
                          </Badge>
                          <p className="text-sm font-semibold text-white">
                            {order?.reference ?? dispute.orderId}
                          </p>
                        </div>
                        <p className="text-sm text-white/70">
                          {order?.title ?? "Order"}
                        </p>
                        <p className="text-xs text-white/50">
                          {disputeReasonLabels[dispute.reasonCategory]} ·{" "}
                          {formatDateTime(dispute.createdAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wider text-white/50">Held at opening</p>
                        <p className="font-bubbledot text-xl text-white">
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
