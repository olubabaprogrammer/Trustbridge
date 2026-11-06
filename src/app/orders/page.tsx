"use client";

import { useEffect, useState } from "react";
import { getOrders } from "@/api/orders";
import { getUsers } from "@/api/users";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Order, OrderStatus, User } from "@/types";

type LoadState = "loading" | "ready" | "error";

const statusLabels: Record<OrderStatus, string> = {
  draft: "Draft",
  awaiting_acceptance: "Awaiting buyer acceptance",
  awaiting_funding: "Awaiting funding",
  in_progress: "In progress",
  awaiting_delivery: "Awaiting delivery confirmation",
  completed: "Completed",
  disputed: "Disputed",
  cancelled: "Cancelled",
};

const statusVariants: Record<OrderStatus, BadgeVariant> = {
  draft: "neutral",
  awaiting_acceptance: "warning",
  awaiting_funding: "warning",
  in_progress: "brand",
  awaiting_delivery: "brand",
  completed: "success",
  disputed: "danger",
  cancelled: "neutral",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getOrders(), getUsers()])
      .then(([ordersData, usersData]) => {
        if (cancelled) {
          return;
        }

        setOrders(ordersData);
        setUsers(usersData);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setErrorMessage(
          error instanceof Error ? error.message : "Something went wrong.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  function handleRetry() {
    setLoadState("loading");
    setErrorMessage(null);
    setReloadToken((token) => token + 1);
  }

  const userNames = new Map(users.map((user) => [user.id, user.fullName]));

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-brand-600">Demo workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
            Orders
          </h1>
          <p className="max-w-2xl text-sm text-ink-700">
            Mock orders loaded through the API layer: components call{" "}
            <code className="rounded bg-surface px-1 py-0.5 font-mono text-xs text-ink-700">
              src/api
            </code>
            , which calls the route handlers in{" "}
            <code className="rounded bg-surface px-1 py-0.5 font-mono text-xs text-ink-700">
              app/api
            </code>
            .
          </p>
        </div>
        <Badge variant="neutral">
          {loadState === "ready" ? `${orders.length} demo orders` : "Loading"}
        </Badge>
      </div>

      {loadState === "loading" ? (
        <Card className="text-sm text-ink-700" role="status">
          Loading orders from the API…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card className="space-y-3 border-danger-600/30">
          <div>
            <h2 className="text-base font-semibold text-ink-900">
              Could not load orders
            </h2>
            <p className="mt-1 text-sm text-ink-700">{errorMessage}</p>
          </div>
          <Button variant="outline" onClick={handleRetry}>
            Try again
          </Button>
        </Card>
      ) : null}

      {loadState === "ready" && orders.length === 0 ? (
        <Card className="text-sm text-ink-700">No orders yet.</Card>
      ) : null}

      {loadState === "ready" && orders.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {orders.map((order) => {
            const milestones = order.agreement?.milestones ?? [];
            const approvedCount = milestones.filter(
              (milestone) => milestone.status === "approved",
            ).length;

            return (
              <Card key={order.id} className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-mono text-xs font-medium text-ink-500">
                      {order.reference}
                    </p>
                    <h2 className="text-lg font-semibold text-ink-900">
                      {order.title}
                    </h2>
                  </div>
                  <Badge variant={statusVariants[order.status]}>
                    {statusLabels[order.status]}
                  </Badge>
                </div>

                <p className="text-sm leading-6 text-ink-700">
                  {order.description}
                </p>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-ink-500">Seller</dt>
                    <dd className="mt-0.5 font-medium text-ink-900">
                      {userNames.get(order.sellerId) ?? "Unknown seller"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Buyer</dt>
                    <dd className="mt-0.5 font-medium text-ink-900">
                      {userNames.get(order.buyerId) ?? "Unknown buyer"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Milestones</dt>
                    <dd className="mt-0.5 font-medium text-ink-900">
                      {approvedCount} of {milestones.length} approved
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Created</dt>
                    <dd className="mt-0.5 font-medium text-ink-900">
                      {formatDate(order.createdAt)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
                  <div>
                    <p className="text-xs text-ink-500">Order total</p>
                    <p className="text-xl font-semibold tracking-tight text-ink-900">
                      {formatCurrency(order.totalAmountKobo, order.currency)}
                    </p>
                  </div>
                  <p className="text-right text-xs text-warning-700">
                    Simulated payment
                    <br />
                    no real money
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}
    </PageContainer>
  );
}
