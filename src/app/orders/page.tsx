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
        if (cancelled) return;
        setOrders(ordersData);
        setUsers(usersData);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          router.push("/demo-login");
          return;
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Could not load orders. Please try again.",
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

  const hasOrders = orders.length > 0;
  const hasFilteredOrders = filteredOrders.length > 0;

  return (
    <PageContainer className="space-y-6 pt-6">
      {/* Header */}
      <div className="flex flex-col gap-4 pb-4 border-b border-white/10 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bubbledot text-xs text-white/50 tracking-wider">
              ORDERS · {roleLabels[user.role].toUpperCase()}
            </span>
            <Badge variant="brand">{roleLabels[user.role]}</Badge>
          </div>
          <h1 className="text-3xl font-mono font-bold tracking-tight text-white uppercase">
            {user.role === "reviewer" ? "All orders" : "My orders"}
          </h1>
          <p className="max-w-2xl text-xs sm:text-sm font-mono leading-relaxed text-ink-600">
            The route handler reads your session and returns only the orders your role
            may see. The browser never filters the full list.
          </p>
          {user.role === "seller" ? (
            <div className="flex flex-wrap gap-2 pt-2">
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

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-end lg:w-auto">
          <Badge variant="neutral" className="w-fit self-start">
            {loadState === "ready"
              ? statusFilter === "all"
                ? `${orders.length} ${orders.length === 1 ? "order" : "orders"}`
                : `${filteredOrders.length} of ${orders.length} orders`
              : "Loading"}
          </Badge>
          <div className="w-full sm:w-60">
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
        <Card tone="dark" className="p-6 text-xs font-mono text-ink-600" role="status">
          Loading orders from the API…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card tone="dark" className="p-6 space-y-3 border-danger-600/30">
          <div>
            <h2 className="text-sm font-mono font-semibold text-white">
              Could not load orders
            </h2>
            <p className="mt-1 text-xs font-mono text-danger-600">{errorMessage}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleRetry}>
            Try again
          </Button>
        </Card>
      ) : null}

      {loadState === "ready" && !hasOrders ? (
        <Card tone="dark" className="text-center py-12 p-6 space-y-2 border-dashed border-white/10">
          <span className="font-bubbledot text-3xl text-white/30 block">00</span>
          <h2 className="text-base font-mono font-semibold text-white">
            No orders yet
          </h2>
          <p className="text-xs font-mono text-ink-600">
            This demo user has no orders. Switch demo users to explore another role.
          </p>
        </Card>
      ) : null}

      {loadState === "ready" && hasOrders && !hasFilteredOrders ? (
        <Card tone="dark" className="text-center py-10 p-6 space-y-3 border-dashed border-white/10">
          <div>
            <h2 className="text-base font-mono font-semibold text-white">
              No orders with this status
            </h2>
            <p className="mt-1 text-xs font-mono text-ink-600">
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
          {/* Mobile Card Rows */}
          <div className="space-y-3 md:hidden">
            {filteredOrders.map((order) => {
              const counterparty = getCounterparty(order, user.role, userNames);

              return (
                <Card
                  key={order.id}
                  tone="inner"
                  className="p-5 space-y-3 bg-inner-card border border-black/5 rounded-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-mono text-[11px] font-bold text-black/50">
                        {order.reference}
                      </p>
                      <h2 className="text-base font-mono font-bold text-black">
                        <Link
                          href={`/orders/${order.id}`}
                          className="hover:underline"
                        >
                          {order.title}
                        </Link>
                      </h2>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-black/10 pt-3 text-xs font-mono">
                    <div>
                      <dt className="text-[10px] uppercase text-black/50 font-bold">
                        {counterparty.label}
                      </dt>
                      <dd className="mt-0.5 font-bold text-black">
                        {counterparty.name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase text-black/50 font-bold">Total</dt>
                      <dd className="mt-0.5 font-bold text-black">
                        {formatCurrency(order.totalAmountKobo, order.currency)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[10px] uppercase text-black/50 font-bold">Last updated</dt>
                      <dd className="mt-0.5 text-black/70">
                        {formatDate(order.updatedAt)}
                      </dd>
                    </div>
                  </dl>

                  <p className="border-t border-black/10 pt-2 text-[10px] font-mono text-warning-700">
                    Simulated payment, no real money.
                  </p>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table on Pale Inner Card */}
          <Card
            padding="none"
            tone="inner"
            className="hidden overflow-hidden md:block bg-inner-card border border-black/5 rounded-2xl shadow-sm"
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-black/10 text-left text-xs font-mono">
                <thead className="bg-black/5">
                  <tr>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-black/60"
                    >
                      Order
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-black/60"
                    >
                      Other party
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-black/60"
                    >
                      Total
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-black/60"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-black/60"
                    >
                      Last updated
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 text-black">
                  {filteredOrders.map((order) => {
                    const counterparty = getCounterparty(
                      order,
                      user.role,
                      userNames,
                    );

                    return (
                      <tr key={order.id} className="hover:bg-white/60 transition-colors">
                        <td className="px-5 py-4 align-top">
                          <p className="text-[11px] font-mono font-bold text-black/40">
                            {order.reference}
                          </p>
                          <p className="mt-0.5 font-bold text-black text-sm">
                            <Link
                              href={`/orders/${order.id}`}
                              className="hover:underline"
                            >
                              {order.title}
                            </Link>
                          </p>
                        </td>
                        <td className="px-5 py-4 align-top">
                          <p className="text-[10px] text-black/50 uppercase font-semibold">
                            {counterparty.label}
                          </p>
                          <p className="mt-0.5 font-medium text-black">
                            {counterparty.name}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 align-top font-bold text-black text-sm">
                          {formatCurrency(
                            order.totalAmountKobo,
                            order.currency,
                          )}
                        </td>
                        <td className="px-5 py-4 align-top">
                          <OrderStatusBadge status={order.status} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 align-top text-black/70">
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
