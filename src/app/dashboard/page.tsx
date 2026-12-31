"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getOrders } from "@/api/orders";
import { fetchInquiries } from "@/api/inquiries";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { ActionBand, type Task } from "@/components/dashboard/ActionBand";
import { OrderRows } from "@/components/dashboard/OrderRows";
import { Badge } from "@/components/ui/Badge";
import {
  ActionLabel,
  Button,
  actionStyles,
  buttonStyles,
} from "@/components/ui/Button";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { formatCurrency } from "@/lib/format";
import { inquiryStatusBadge } from "@/lib/inquiryLabels";
import { needsReply, nextOrderAction } from "@/lib/nextAction";
import type { Inquiry, Order } from "@/types";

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

const textLink =
  "relative text-sm font-medium text-ink-900 underline decoration-field underline-offset-4 transition-colors after:absolute after:inset-x-0 after:-inset-y-3 after:content-[''] hover:decoration-ink-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600";

function SectionError({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <ErrorPanel
      title={message}
      headingLevel="p"
      actions={
        <Button variant="outline" size="lg" onClick={onRetry}>
          {retryLabel}
        </Button>
      }
    >
      Check your connection and try again.
    </ErrorPanel>
  );
}

function SectionHeading({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 pb-4">
      <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
        {title}
      </h2>
      <Link href={href} className={cn(textLink, "shrink-0")}>
        {linkLabel}
      </Link>
    </div>
  );
}

/** Placeholder rows with the same height and lines as the real ones. */
function RowsLoading({ label, rows }: { label: string; rows: number }) {
  return (
    <div role="status" className="divide-y divide-line border-t border-line">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex min-h-[89px] items-center justify-between gap-6"
        >
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

/** Large serif money figure. The serif has no naira sign, so that stays sans. */
function MoneyFigure({ amountKobo }: { amountKobo: number }) {
  const [, sign, digits] =
    /^(\D*)(.*)$/.exec(formatCurrency(amountKobo, "NGN")) ?? [];

  return (
    <>
      <span className="mr-1 text-[0.62em]">{sign}</span>
      <span className="font-serif italic tracking-[-0.02em]">{digits}</span>
    </>
  );
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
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

  const tasks: Task[] = [
    ...orders.flatMap((order) => {
      const action = nextOrderAction(order, user);

      return action
        ? [
            {
              key: order.id,
              href: `/orders/${order.id}`,
              action,
              about: `${order.title} · ${order.reference}`,
              detail: formatCurrency(order.totalAmountKobo, order.currency),
            },
          ]
        : [];
    }),
    ...inquiries
      .filter((inquiry) => needsReply(inquiry, user))
      .map((inquiry) => ({
        key: inquiry.id,
        href: `/inquiries/${inquiry.id}`,
        action: `Reply to ${
          isSeller
            ? inquiry.buyer?.fullName || "the buyer"
            : inquiry.business?.name || "the seller"
        }`,
        about: inquiry.itemTitle,
        detail: inquiry.messages?.at(-1)?.message ?? "",
      })),
  ];

  const loading = ordersState === "loading" || inquiriesState === "loading";
  const incomplete = ordersState === "error" || inquiriesState === "error";

  const overview = loading
    ? "Loading your orders and inquiries…"
    : incomplete
      ? "Some of your information did not load."
      : `${
          tasks.length === 0
            ? "Nothing needs you"
            : `${plural(tasks.length, "thing needs", "things need")} you`
        }. ${
          activeOrders.length === 0
            ? "No orders are"
            : plural(activeOrders.length, "order is", "orders are")
        } active.`;

  const counts = [
    {
      label: "Completed orders",
      value: ordersReady ? completedOrders.length : "—",
    },
    {
      label: "Active orders",
      value: ordersReady ? activeOrders.length : "—",
    },
    isReviewer
      ? {
          label: "Disputed orders",
          value: ordersReady ? disputedOrders.length : "—",
        }
      : {
          label: "Open inquiries",
          value: inquiriesState === "ready" ? pendingInquiries.length : "—",
        },
  ];

  // Finished work is summed up beside the list unless it is all there is.
  const showActive = activeOrders.length > 0 || orders.length === 0;
  const listedOrders = (showActive ? activeOrders : orders).slice(0, 5);

  return (
    <div className="mx-auto flex w-full max-w-[1920px] flex-col px-[var(--edge)] pb-16 pt-8 lg:pb-24 lg:pt-12">
      {/* On phones the buttons drop below the tasks; the header dissolves so
          they can be ordered with the sections. */}
      <header className="contents lg:flex lg:items-end lg:justify-between lg:gap-10">
        <div className="order-1 min-w-0">
          <h1 className="text-balance text-4xl font-normal leading-none tracking-[-0.04em] text-ink-700 [overflow-wrap:anywhere] md:text-5xl lg:text-[64px]">
            Welcome,{" "}
            <span className="font-serif text-[1.16em] italic leading-[0.9] tracking-[-0.02em] text-brand-700">
              {user.fullName}
            </span>
          </h1>
          <p className="mt-3 text-base leading-6 text-ink-600 lg:mt-5 lg:text-lg">
            {overview}
          </p>
        </div>

        <div className="order-3 mt-8 flex flex-col items-center gap-5 sm:flex-row lg:mt-0 lg:shrink-0 lg:flex-row-reverse lg:gap-7">
          <Link
            href={isSeller ? "/orders/new" : isBuyer ? "/sellers" : "/disputes"}
            className={actionStyles("w-full sm:w-auto")}
          >
            <ActionLabel>
              {isSeller
                ? "New order agreement"
                : isBuyer
                  ? "Browse sellers"
                  : "Open disputes"}
            </ActionLabel>
          </Link>
          {isSeller ? (
            <Link href="/seller/track-record" className={textLink}>
              View track record
            </Link>
          ) : null}
        </div>
      </header>

      <ActionBand
        className="order-2 mt-8 lg:mt-14"
        tasks={tasks}
        loading={loading}
        incomplete={incomplete}
      />

      <div className="order-4 mt-14 grid gap-x-16 gap-y-14 lg:mt-[72px] xl:grid-cols-12 xl:items-start">
        <section className="min-w-0 xl:col-span-8">
          <SectionHeading
            title={showActive ? "Active orders" : "Recent orders"}
            href="/orders"
            linkLabel="View all orders"
          />

          {ordersState === "loading" ? (
            <RowsLoading label="Loading orders…" rows={4} />
          ) : ordersState === "error" ? (
            <SectionError
              message="Your orders could not load."
              retryLabel="Reload orders"
              onRetry={retryOrders}
            />
          ) : orders.length === 0 ? (
            <div className="border-t border-line pt-5">
              <p className="text-lg font-medium tracking-[-0.02em] text-ink-900">
                No orders yet
              </p>
              <p className="mt-1 max-w-md text-base leading-6 text-ink-600">
                {isSeller
                  ? "Create an order agreement or wait for clients to send inquiries."
                  : isBuyer
                    ? "Connect with a seller to begin your first order."
                    : "Orders across the platform will appear here."}
              </p>
              {isBuyer ? (
                <Link
                  href="/sellers"
                  className={buttonStyles({
                    variant: "outline",
                    size: "lg",
                    className: "mt-5",
                  })}
                >
                  Find sellers
                </Link>
              ) : null}
            </div>
          ) : (
            <OrderRows orders={listedOrders} />
          )}
        </section>

        <div className="grid min-w-0 gap-x-16 gap-y-14 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
          <section aria-label="Summary">
            <dl>
              <div className="flex flex-col-reverse gap-2 pb-5">
                <dt className="text-base text-ink-600">
                  {isBuyer ? "Completed spend" : "Completed volume"}
                </dt>
                <dd className="text-5xl leading-none text-ink-900 lg:text-[64px]">
                  {ordersReady ? (
                    <MoneyFigure amountKobo={totalVolumeKobo} />
                  ) : ordersState === "loading" ? (
                    <Skeleton className="h-12 w-52 lg:h-16" />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              {counts.map((item) => (
                <div
                  key={item.label}
                  className="flex items-baseline justify-between gap-4 border-t border-line py-3"
                >
                  <dt className="text-base text-ink-600">{item.label}</dt>
                  <dd className="text-lg font-medium text-ink-900 tabular-nums">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="min-w-0">
            <SectionHeading
              title="Inquiries"
              href="/inquiries"
              linkLabel="View all inquiries"
            />

            {inquiriesState === "loading" ? (
              <RowsLoading label="Loading inquiries…" rows={2} />
            ) : inquiriesState === "error" ? (
              <SectionError
                message="Your inquiries could not load."
                retryLabel="Reload inquiries"
                onRetry={retryInquiries}
              />
            ) : inquiries.length === 0 ? (
              <div className="border-t border-line pt-5">
                <p className="text-lg font-medium tracking-[-0.02em] text-ink-900">
                  No inquiries yet
                </p>
                <p className="mt-1 text-base leading-6 text-ink-600">
                  {isSeller
                    ? "Requests from prospective clients will appear here."
                    : isBuyer
                      ? "Requests you send to sellers will show here."
                      : "No open inquiries."}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {inquiries.slice(0, 4).map((inquiry) => {
                  const status = inquiryStatusBadge(inquiry.status);
                  const last = inquiry.messages?.at(-1);

                  return (
                    <li key={inquiry.id}>
                      <Link
                        href={`/inquiries/${inquiry.id}`}
                        className="-mx-3 block rounded-[16px] px-3 py-5 transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
                      >
                        <span className="flex items-start justify-between gap-4">
                          <span className="min-w-0 text-lg font-medium leading-6 tracking-[-0.02em] text-ink-900 [overflow-wrap:anywhere]">
                            {inquiry.itemTitle}
                          </span>
                          <Badge variant={status.variant} className="shrink-0">
                            {status.label}
                          </Badge>
                        </span>
                        <span className="mt-1 line-clamp-2 text-sm leading-5 text-ink-600 [overflow-wrap:anywhere]">
                          {last
                            ? `${last.senderId === user.id ? "You" : (last.senderId === inquiry.buyerId ? inquiry.buyer?.fullName : inquiry.business?.name) || "Client"}: ${last.message}`
                            : isSeller
                              ? inquiry.buyer?.fullName || "Buyer"
                              : inquiry.business?.name || "Seller"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
