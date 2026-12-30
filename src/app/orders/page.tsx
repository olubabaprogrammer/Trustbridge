"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getOrders } from "@/api/orders";
import { getUsers } from "@/api/users";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { PageContainer } from "@/components/ui/PageContainer";
import { Select } from "@/components/ui/Select";
import { formatCurrency, formatDate } from "@/lib/format";
import { orderStatusLabels, orderStatusOrder } from "@/lib/orderLabels";
import type { Order, OrderStatus, PublicUser, UserRole } from "@/types";

type LoadState = "loading" | "ready" | "error";
type StatusFilter = OrderStatus | "all";

const roleLabels: Record<UserRole, string> = {
  buyer: "Buyer",
  seller: "Seller",
  reviewer: "Reviewer",
};

function getCounterpartyName(
  order: Order,
  role: UserRole,
  userNames: Map<string, string>,
): string {
  const buyer = userNames.get(order.buyerId) ?? "Unknown buyer";
  const seller = userNames.get(order.sellerId) ?? "Unknown seller";

  if (role === "buyer") return seller;
  if (role === "seller") return buyer;
  return `${buyer} / ${seller}`;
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
  const [users, setUsers] = useState<PublicUser[]>([]);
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

  const partyLabel =
    user.role === "buyer"
      ? "Seller"
      : user.role === "seller"
        ? "Buyer"
        : "Buyer / seller";

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <header className="flex flex-col gap-6 border-b border-line pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
            Orders · {roleLabels[user.role]}
          </p>
          <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
            {user.role === "reviewer" ? "All orders" : "My orders"}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-600">
            {user.role === "reviewer"
              ? "Every order you can review, with its current status."
              : "Follow each order from agreement to delivery."}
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
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  Public profile
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="w-full space-y-2 sm:w-60">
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
          <p className="min-h-4 text-xs text-ink-600" aria-live="polite">
            {loadState !== "ready"
              ? null
              : statusFilter === "all"
                ? `${orders.length} ${orders.length === 1 ? "order" : "orders"}`
                : `${filteredOrders.length} of ${orders.length} orders`}
          </p>
        </div>
      </header>

      {loadState === "loading" ? (
        <Card className="text-sm text-ink-600" role="status">
          Loading orders…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <div
          role="alert"
          className="space-y-3 rounded-[28px] border border-danger-600 bg-danger-50 p-6 text-danger-700"
        >
          <h2 className="text-sm font-medium">Could not load orders</h2>
          <p className="text-xs">{errorMessage}</p>
          <Button variant="outline" size="sm" onClick={handleRetry}>
            Try again
          </Button>
        </div>
      ) : null}

      {loadState === "ready" && !hasOrders ? (
        <Card tone="inner" className="space-y-3">
          <h2 className="text-lg font-medium text-ink-900">No orders yet</h2>
          <p className="text-sm text-ink-600">
            {user.role === "seller"
              ? "Create an agreement to start your first order."
              : user.role === "buyer"
                ? "Find a seller and request a quote to start your first order."
                : "Orders will appear here once buyers and sellers create them."}
          </p>
          {user.role !== "reviewer" ? (
            <Link
              href={user.role === "seller" ? "/orders/new" : "/sellers"}
              className={buttonStyles({ size: "sm" })}
            >
              {user.role === "seller" ? "New order" : "Browse sellers"}
            </Link>
          ) : null}
        </Card>
      ) : null}

      {loadState === "ready" && hasOrders && !hasFilteredOrders ? (
        <Card tone="inner" className="space-y-3">
          <h2 className="text-lg font-medium text-ink-900">
            No orders with this status
          </h2>
          <p className="text-sm text-ink-600">Try a different status filter.</p>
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
          {/* Phones: one tappable row per order */}
          <ul className="divide-y divide-line border-b border-line md:hidden">
            {filteredOrders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="block space-y-3 py-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-medium text-ink-900">
                        {order.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {order.reference}
                      </p>
                    </div>
                    <OrderStatusBadge
                      status={order.status}
                      className="shrink-0"
                    />
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <p className="min-w-0 text-xs text-ink-600">
                      {getCounterpartyName(order, user.role, userNames)} ·
                      Updated {formatDate(order.updatedAt)}
                    </p>
                    <p className="shrink-0 text-sm font-medium text-ink-900 tabular-nums">
                      {formatCurrency(order.totalAmountKobo, order.currency)}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-ink-500">
                  <th scope="col" className="py-3 pl-3 pr-4 font-medium">
                    Order
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {partyLabel}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Last updated
                  </th>
                  <th scope="col" className="py-3 pl-4 pr-3 text-right font-medium">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  // The title link stretches over the row, so the whole row is
                  // clickable while the table stays a real table.
                  <tr
                    key={order.id}
                    className="relative border-b border-line transition-colors hover:bg-surface-card"
                  >
                    <td className="py-4 pl-3 pr-4">
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-medium text-ink-900 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-600"
                      >
                        {order.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {order.reference}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-ink-700">
                      {getCounterpartyName(order, user.role, userNames)}
                    </td>
                    <td className="px-4 py-4">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-ink-700">
                      {formatDate(order.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-right font-medium text-ink-900 tabular-nums">
                      {formatCurrency(order.totalAmountKobo, order.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </PageContainer>
  );
}
