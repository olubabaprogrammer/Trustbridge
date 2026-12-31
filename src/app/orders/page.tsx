"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getOrders } from "@/api/orders";
import { getUsers } from "@/api/users";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import {
  ActionLabel,
  Button,
  actionStyles,
  buttonStyles,
} from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { textLink } from "@/components/ui/DisplayTitle";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { OpenRowsSkeleton } from "@/components/ui/Skeleton";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDate } from "@/lib/format";
import { orderStatusLabels, orderStatusOrder } from "@/lib/orderLabels";
import type { Order, OrderStatus, PublicUser, UserRole } from "@/types";

type LoadState = "loading" | "ready" | "error";
type StatusFilter = OrderStatus | "all";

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
          error instanceof ApiError
            ? error.message
            : "Check your connection and try again.",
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
    <PageContainer className="space-y-10 lg:space-y-14">
      <PageHeader
        title={user.role === "reviewer" ? "All orders" : "My orders"}
        actions={
          user.role === "seller" ? (
            <>
              <Link
                href="/seller/track-record"
                className={cn(textLink, "mr-3")}
              >
                My track record
              </Link>
              {user.businessId ? (
                <Link
                  href={`/sellers/${user.businessId}`}
                  className={cn(textLink, "mr-3")}
                >
                  Public profile
                </Link>
              ) : null}
              <Link href="/orders/new" className={actionStyles()}>
                <ActionLabel>New order agreement</ActionLabel>
              </Link>
            </>
          ) : null
        }
      >
        <p>
          {user.role === "reviewer"
            ? "Every order you can review, with its current status."
            : "Follow each order from agreement to delivery."}
        </p>
      </PageHeader>

      {loadState === "ready" && hasOrders ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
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
          <p className="text-base text-ink-600 sm:pb-2.5" aria-live="polite">
            {statusFilter === "all"
              ? `${orders.length} ${orders.length === 1 ? "order" : "orders"}`
              : `${filteredOrders.length} of ${orders.length} orders`}
          </p>
        </div>
      ) : null}

      {loadState === "loading" ? (
        <OpenRowsSkeleton label="Loading orders…" rows={5} />
      ) : null}

      {loadState === "error" ? (
        <ErrorPanel
          title="Could not load orders"
          actions={
            <Button variant="outline" size="lg" onClick={handleRetry}>
              Try again
            </Button>
          }
        >
          {errorMessage}
        </ErrorPanel>
      ) : null}

      {loadState === "ready" && !hasOrders ? (
        <Card tone="inner" className="space-y-3">
          <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">No orders yet</h2>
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
              className={buttonStyles({ size: "lg" })}
            >
              {user.role === "seller" ? "New order" : "Browse sellers"}
            </Link>
          ) : null}
        </Card>
      ) : null}

      {loadState === "ready" && hasOrders && !hasFilteredOrders ? (
        <Card tone="inner" className="space-y-3">
          <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
            No orders with this status
          </h2>
          <p className="text-sm text-ink-600">Try a different status filter.</p>
          <Button
            variant="outline"
            size="lg"
            onClick={() => setStatusFilter("all")}
          >
            Clear filter
          </Button>
        </Card>
      ) : null}

      {loadState === "ready" && hasFilteredOrders ? (
        <>
          {/* Phones: one tappable row per order */}
          <ul className="-mt-4 divide-y divide-line border-y border-line md:hidden">
            {filteredOrders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="block space-y-3 py-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-medium tracking-[-0.02em] text-ink-900 [overflow-wrap:anywhere]">
                        {order.title}
                      </h2>
                      <p className="mt-0.5 text-sm text-ink-600">
                        {order.reference}
                      </p>
                    </div>
                    <OrderStatusBadge
                      status={order.status}
                      className="shrink-0"
                    />
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <p className="min-w-0 text-sm text-ink-600">
                      {getCounterpartyName(order, user.role, userNames)} ·
                      Updated {formatDate(order.updatedAt)}
                    </p>
                    <p className="shrink-0 text-base font-medium text-ink-900 tabular-nums">
                      {formatCurrency(order.totalAmountKobo, order.currency)}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <div className="-mt-4 hidden md:block lg:-mt-6">
            <table className="w-full text-left text-base">
              <thead>
                <tr className="border-b border-line text-sm text-ink-600">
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
                    <td className="py-5 pl-3 pr-4">
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-medium text-ink-900 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-600"
                      >
                        {order.title}
                      </Link>
                      <p className="mt-0.5 text-sm text-ink-600">
                        {order.reference}
                      </p>
                    </td>
                    <td className="px-4 py-5 text-ink-700">
                      {getCounterpartyName(order, user.role, userNames)}
                    </td>
                    <td className="px-4 py-5">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-5 text-ink-700">
                      {formatDate(order.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap py-5 pl-4 pr-3 text-right font-medium text-ink-900 tabular-nums">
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
