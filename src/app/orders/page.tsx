"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getOrders } from "@/api/orders";
import { getUsers } from "@/api/users";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { PageContainer } from "@/components/ui/PageContainer";
import { Select } from "@/components/ui/Select";
import { formatCurrency, formatDate } from "@/lib/format";
import { orderStatusLabels, orderStatusOrder } from "@/lib/orderLabels";
import type { Order, OrderStatus, User, UserRole } from "@/types";

type LoadState = "loading" | "ready" | "error";
type StatusFilter = OrderStatus | "all";

const roleLabels: Record<UserRole, string> = {
  buyer: "Buyer",
  seller: "Seller",
  reviewer: "Reviewer",
};

function getCounterparty(
  order: Order,
  role: UserRole,
  userNames: Map<string, string>,
): { label: string; name: string } {
  if (role === "buyer") {
    return {
      label: "Seller",
      name: userNames.get(order.sellerId) ?? "Unknown seller",
    };
  }

  if (role === "seller") {
    return {
      label: "Buyer",
      name: userNames.get(order.buyerId) ?? "Unknown buyer",
    };
  }

  return {
    label: "Buyer / seller",
    name: `${userNames.get(order.buyerId) ?? "Unknown buyer"} / ${
      userNames.get(order.sellerId) ?? "Unknown seller"
    }`,
  };
}

export default function OrdersPage() {
  return (
    <RoleGuard allowedRoles={["buyer", "seller", "reviewer"]}>
      <OrdersContent />
    </RoleGuard>
  );
}

function OrdersContent() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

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

        if (error instanceof ApiError && error.status === 401) {
          router.replace("/demo-login");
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
  }, [reloadToken, router]);

  function handleRetry() {
    setLoadState("loading");
    setErrorMessage(null);
    setReloadToken((token) => token + 1);
  }

  if (!user) {
    return null;
  }

  const userNames = new Map(users.map((item) => [item.id, item.fullName]));
  const filteredOrders =
    statusFilter === "all"
      ? orders
      : orders.filter((order) => order.status === statusFilter);
  const heading = user.role === "reviewer" ? "All orders" : "My orders";
  const hasOrders = orders.length > 0;
  const hasFilteredOrders = filteredOrders.length > 0;

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-medium text-brand-600">Demo workspace</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
              {heading}
            </h1>
            <Badge variant="brand">{roleLabels[user.role]} demo</Badge>
          </div>
          <p className="max-w-2xl text-sm leading-6 text-ink-700">
            The route handler reads your demo cookie and returns only the orders
            your role may see. The browser never filters the full list.
          </p>
          {user.role === "seller" ? (
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/seller/track-record"
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                My track record
              </Link>
              {user.businessId ? (
                <Link
                  href={`/sellers/${user.businessId}`}
                  className={buttonStyles({
                    variant: "outline",
                    size: "sm",
                  })}
                >
                  Public profile
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end lg:w-auto">
          <Badge variant="neutral" className="w-fit">
            {loadState === "ready"
              ? statusFilter === "all"
                ? `${orders.length} ${orders.length === 1 ? "order" : "orders"}`
                : `${filteredOrders.length} of ${orders.length} orders`
              : "Loading"}
          </Badge>
          <div className="w-full sm:w-64">
            <Select
              label="Filter by status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
            >
              <option value="all">All statuses</option>
              {orderStatusOrder.map((status) => (
                <option key={status} value={status}>
                  {orderStatusLabels[status]}
                </option>
              ))}
            </Select>
          </div>
        </div>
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

      {loadState === "ready" && !hasOrders ? (
        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-ink-900">
            No orders yet
          </h2>
          <p className="text-sm text-ink-700">
            This demo user has no orders. Switch demo users to explore another
            role.
          </p>
        </Card>
      ) : null}

      {loadState === "ready" && hasOrders && !hasFilteredOrders ? (
        <Card className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-ink-900">
              No orders with this status
            </h2>
            <p className="mt-1 text-sm text-ink-700">
              Try a different status filter.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setStatusFilter("all")}
          >
            Clear filter
          </Button>
        </Card>
      ) : null}

      {loadState === "ready" && hasFilteredOrders ? (
        <>
          <div className="space-y-4 md:hidden">
            {filteredOrders.map((order) => {
              const counterparty = getCounterparty(order, user.role, userNames);

              return (
                <Card key={order.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-mono text-xs font-medium text-ink-500">
                        {order.reference}
                      </p>
                      <h2 className="text-base font-semibold text-ink-900">
                        <Link
                          href={`/orders/${order.id}`}
                          className="hover:text-brand-700"
                        >
                          {order.title}
                        </Link>
                      </h2>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm">
                    <div>
                      <dt className="text-xs text-ink-500">
                        {counterparty.label}
                      </dt>
                      <dd className="mt-0.5 font-medium text-ink-900">
                        {counterparty.name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-500">Total</dt>
                      <dd className="mt-0.5 font-medium text-ink-900">
                        {formatCurrency(order.totalAmountKobo, order.currency)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-ink-500">Last updated</dt>
                      <dd className="mt-0.5 text-ink-700">
                        {formatDate(order.updatedAt)}
                      </dd>
                    </div>
                  </dl>

                  <p className="border-t border-line pt-3 text-xs text-warning-700">
                    Simulated payment, no real money.
                  </p>
                </Card>
              );
            })}
          </div>

          <Card padding="none" className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-line text-left text-sm">
                <thead className="bg-canvas">
                  <tr>
                    <th
                      scope="col"
                      className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-500"
                    >
                      Order
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-500"
                    >
                      Other party
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-500"
                    >
                      Total
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-500"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-500"
                    >
                      Last updated
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredOrders.map((order) => {
                    const counterparty = getCounterparty(
                      order,
                      user.role,
                      userNames,
                    );

                    return (
                      <tr key={order.id} className="hover:bg-canvas/60">
                        <td className="px-5 py-4 align-top">
                          <p className="font-mono text-xs text-ink-500">
                            {order.reference}
                          </p>
                          <p className="mt-1 font-medium text-ink-900">
                            <Link
                              href={`/orders/${order.id}`}
                              className="hover:text-brand-700"
                            >
                              {order.title}
                            </Link>
                          </p>
                        </td>
                        <td className="px-5 py-4 align-top">
                          <p className="text-xs text-ink-500">
                            {counterparty.label}
                          </p>
                          <p className="mt-1 text-ink-900">
                            {counterparty.name}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 align-top font-medium text-ink-900">
                          {formatCurrency(
                            order.totalAmountKobo,
                            order.currency,
                          )}
                        </td>
                        <td className="px-5 py-4 align-top">
                          <OrderStatusBadge status={order.status} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 align-top text-ink-700">
                          {formatDate(order.updatedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : null}
    </PageContainer>
  );
}
