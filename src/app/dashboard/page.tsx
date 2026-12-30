"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { getOrders } from "@/api/orders";
import { fetchInquiries } from "@/api/inquiries";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Inquiry, Order } from "@/types";

const orderStatusLabel: Record<Order["status"], string> = {
  draft: "Draft",
  awaiting_acceptance: "Awaiting acceptance",
  awaiting_funding: "Awaiting funding",
  in_progress: "In progress",
  awaiting_delivery: "Awaiting delivery",
  disputed: "Disputed",
  completed: "Completed",
  cancelled: "Cancelled",
};

type LoadState = "loading" | "ready" | "error";

// The guard must wrap the content: it owns the login redirect and the
// session-error message, so nothing may return early above it.
export default function DashboardPage() {
  return (
    <RoleGuard allowedRoles={["buyer", "seller", "reviewer"]}>
      <DashboardContent />
    </RoleGuard>
  );
}

function SectionError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-[28px] border border-danger-600 bg-danger-50 p-6 text-danger-700"
    >
      <p className="text-sm font-medium">{message}</p>
      <p className="text-xs">Check your connection and try again.</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function DashboardContent() {
  const { user } = useCurrentUser();
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [ordersState, setOrdersState] = useState<LoadState>("loading");
  const [inquiriesState, setInquiriesState] = useState<LoadState>("loading");
  const [ordersReload, setOrdersReload] = useState(0);
  const [inquiriesReload, setInquiriesReload] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getOrders()
      .then((data) => {
        if (cancelled) return;
        setOrders(data);
        setOrdersState("ready");
      })
      .catch(() => {
        if (!cancelled) setOrdersState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [ordersReload]);

  useEffect(() => {
    let cancelled = false;

    fetchInquiries()
      .then((data) => {
        if (cancelled) return;
        setInquiries(data);
        setInquiriesState("ready");
      })
      .catch(() => {
        if (!cancelled) setInquiriesState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [inquiriesReload]);

  function retryOrders() {
    setOrdersState("loading");
    setOrdersReload((token) => token + 1);
  }

  function retryInquiries() {
    setInquiriesState("loading");
    setInquiriesReload((token) => token + 1);
  }

  if (!user) {
    return null;
  }

  const isSeller = user.role === "seller";
  const isBuyer = user.role === "buyer";
  const isReviewer = user.role === "reviewer";

  const ordersReady = ordersState === "ready";
  const activeOrders = orders.filter(
    (o) => !["completed", "cancelled"].includes(o.status),
  );
  const completedOrders = orders.filter((o) => o.status === "completed");
  const disputedOrders = orders.filter((o) => o.status === "disputed");
  const pendingInquiries = inquiries.filter((i) => i.status === "open");

  const totalVolumeKobo = completedOrders.reduce(
    (sum, o) => sum + (Number(o.totalAmountKobo) || 0),
    0,
  );

  const roleHeading = isSeller
    ? "Seller Dashboard"
    : isBuyer
    ? "Buyer Dashboard"
    : "Reviewer Dashboard";

  const roleSubtitle = isSeller
    ? "Manage your studio orders, client inquiries, and milestone releases."
    : isBuyer
    ? "Track your custom fashion orders, milestones, and makers."
    : "Monitor platform orders, active disputes, and case resolutions.";

  return (
    <PageContainer className="py-10 sm:py-14 space-y-12">
      {/* 1. Dashboard Header */}
      <header className="flex flex-col gap-6 border-b border-line pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
            {roleHeading}
          </p>
          <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
            Welcome, {user.fullName}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-600">
            {roleSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isSeller ? (
            <>
              <Link
                href="/orders/new"
                className="inline-flex items-center justify-center rounded-full bg-ink-900 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-ink-700"
              >
                New Order Agreement
              </Link>
              <Link
                href="/seller/track-record"
                className="inline-flex items-center justify-center rounded-full border border-line bg-white px-5 py-2.5 text-xs font-medium text-ink-900 transition-colors hover:border-ink-500"
              >
                View Track Record
              </Link>
            </>
          ) : null}

          {isBuyer ? (
            <Link
              href="/sellers"
              className="inline-flex items-center justify-center rounded-full bg-ink-900 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-ink-700"
            >
              Browse Sellers
            </Link>
          ) : null}

          {isReviewer ? (
            <>
              <Link
                href="/disputes"
                className="inline-flex items-center justify-center rounded-full bg-ink-900 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-ink-700"
              >
                Open Disputes
              </Link>
              <Link
                href="/orders"
                className="inline-flex items-center justify-center rounded-full border border-line bg-white px-5 py-2.5 text-xs font-medium text-ink-900 transition-colors hover:border-ink-500"
              >
                All Orders
              </Link>
            </>
          ) : null}
        </div>
      </header>

      {/* 2. Overview Metrics */}
      <section aria-label="Key metrics" className="space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
          Overview
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          <div className="flex flex-col justify-between gap-4 rounded-[28px] border border-line bg-surface p-6">
            <p className="text-xs font-medium text-ink-500">Active Orders</p>
            <p className="text-3xl font-normal tracking-[-0.03em] text-ink-900 tabular-nums sm:text-4xl">
              {ordersReady ? activeOrders.length : "—"}
            </p>
            <p className="text-xs text-ink-500">
              In production or awaiting funding
            </p>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-[28px] border border-line bg-surface p-6">
            <p className="text-xs font-medium text-ink-500">
              Completed Orders
            </p>
            <p className="text-3xl font-normal tracking-[-0.03em] text-ink-900 tabular-nums sm:text-4xl">
              {ordersReady ? completedOrders.length : "—"}
            </p>
            <p className="text-xs text-ink-500">Delivered and released</p>
          </div>

          {isReviewer ? (
            <Link
              href="/disputes"
              className="group flex flex-col justify-between gap-4 rounded-[28px] border border-line bg-surface p-6 transition-colors hover:border-ink-500 hover:bg-surface-card"
            >
              <p className="text-xs font-medium text-ink-500">
                Disputed Orders
              </p>
              <p className="text-3xl font-normal tracking-[-0.03em] text-ink-900 tabular-nums sm:text-4xl">
                {ordersReady ? disputedOrders.length : "—"}
              </p>
              <p className="inline-flex items-center gap-1 text-xs font-medium text-ink-700 group-hover:text-ink-900">
                <span>Review disputes</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </p>
            </Link>
          ) : (
            <Link
              href="/inquiries"
              className="group flex flex-col justify-between gap-4 rounded-[28px] border border-line bg-surface p-6 transition-colors hover:border-ink-500 hover:bg-surface-card"
            >
              <p className="text-xs font-medium text-ink-500">
                {isSeller ? "Client Inquiries" : "My Inquiries"}
              </p>
              <p className="text-3xl font-normal tracking-[-0.03em] text-ink-900 tabular-nums sm:text-4xl">
                {inquiriesState === "ready" ? pendingInquiries.length : "—"}
              </p>
              <p className="inline-flex items-center gap-1 text-xs font-medium text-ink-700 group-hover:text-ink-900">
                <span>Open Inquiries &amp; Chats</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </p>
            </Link>
          )}

          <div className="flex flex-col justify-between gap-4 rounded-[28px] border border-line bg-surface p-6">
            <p className="text-xs font-medium text-ink-500">
              {isSeller
                ? "Completed Volume"
                : isBuyer
                ? "Completed Spend"
                : "Completed Volume"}
            </p>
            <p className="text-2xl font-normal tracking-[-0.03em] text-ink-900 tabular-nums sm:text-3xl">
              {ordersReady ? formatCurrency(totalVolumeKobo, "NGN") : "—"}
            </p>
            <p className="text-xs text-ink-500">Released across orders</p>
          </div>
        </div>
      </section>

      {/* 3. Main Category Sections */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Primary Category: Orders */}
        <section className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-sm font-medium tracking-[-0.01em] text-ink-900">
              Recent Orders
            </h2>
            <Link
              href="/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-600 transition-colors hover:text-ink-900"
            >
              <span>View all orders</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {ordersState === "loading" ? (
            <div
              role="status"
              className="rounded-[28px] border border-line bg-surface p-8 text-xs text-ink-600"
            >
              Loading orders…
            </div>
          ) : ordersState === "error" ? (
            <SectionError
              message="Your orders could not load."
              onRetry={retryOrders}
            />
          ) : orders.length === 0 ? (
            <div className="space-y-3 rounded-[28px] border border-dashed border-line bg-surface-card px-6 py-12 text-center">
              <p className="text-sm font-medium text-ink-900">
                No orders yet
              </p>
              <p className="mx-auto max-w-sm text-xs leading-relaxed text-ink-600">
                {isSeller
                  ? "Create an order agreement or wait for clients to send inquiries."
                  : isBuyer
                  ? "Connect with a seller to begin your first order."
                  : "Orders across the platform will appear here."}
              </p>
              {isBuyer ? (
                <div className="pt-2">
                  <Link
                    href="/sellers"
                    className="inline-flex items-center justify-center rounded-full border border-line bg-white px-4 py-2 text-xs font-medium text-ink-900 transition-colors hover:border-ink-500"
                  >
                    Find Sellers
                  </Link>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-[28px] border border-line bg-surface">
              {orders.slice(0, 5).map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  className="flex flex-col justify-between gap-4 px-6 py-5 transition-colors hover:bg-surface-card sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {order.title}
                    </p>
                    <p className="text-xs text-ink-500">
                      {order.reference} · {formatDate(order.createdAt)} ·{" "}
                      {order.agreement?.milestones.length || 0} milestone(s)
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-6 sm:justify-end">
                    <span className="rounded-full border border-line bg-surface-50 px-3 py-1 text-[11px] font-medium text-ink-700">
                      {orderStatusLabel[order.status]}
                    </span>
                    <span className="min-w-[96px] text-right text-sm font-medium text-ink-900 tabular-nums">
                      {formatCurrency(order.totalAmountKobo, order.currency)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Secondary Category: Inquiries & Chats */}
        <section className="space-y-4 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-sm font-medium tracking-[-0.01em] text-ink-900">
              Recent Inquiries
            </h2>
            <Link
              href="/inquiries"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-600 transition-colors hover:text-ink-900"
            >
              <span>Inquiries &amp; Chats</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {inquiriesState === "loading" ? (
            <div
              role="status"
              className="rounded-[28px] border border-line bg-surface p-8 text-xs text-ink-600"
            >
              Loading inquiries…
            </div>
          ) : inquiriesState === "error" ? (
            <SectionError
              message="Your inquiries could not load."
              onRetry={retryInquiries}
            />
          ) : inquiries.length === 0 ? (
            <div className="space-y-2 rounded-[28px] border border-dashed border-line bg-surface-card px-6 py-10 text-center">
              <p className="text-sm font-medium text-ink-900">
                No inquiries yet
              </p>
              <p className="text-xs leading-relaxed text-ink-600">
                {isSeller
                  ? "Inquiries from prospective clients will appear here."
                  : isBuyer
                  ? "Requests you send to sellers will show here."
                  : "No open inquiries."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-[28px] border border-line bg-surface">
              {inquiries.slice(0, 4).map((inq) => (
                <Link
                  key={inq.id}
                  href={`/inquiries/${inq.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-card"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-medium text-ink-900">
                      {inq.itemTitle}
                    </p>
                    <p className="truncate text-xs text-ink-500">
                      {isSeller
                        ? inq.buyer?.fullName || "Buyer"
                        : inq.business?.name || "Seller"}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-full border border-line bg-surface-50 px-2.5 py-0.5 text-[11px] font-medium capitalize text-ink-700">
                    {inq.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
