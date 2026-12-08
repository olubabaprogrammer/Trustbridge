"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { getOrders } from "@/api/orders";
import { fetchInquiries } from "@/api/inquiries";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { PageContainer } from "@/components/ui/PageContainer";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Order, Inquiry } from "@/types";

export default function DashboardPage() {
  const { user } = useCurrentUser();
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getOrders().catch(() => []),
      fetchInquiries().catch(() => []),
    ]).then(([ordersData, inquiriesData]) => {
      setOrders(ordersData);
      setInquiries(inquiriesData);
      setLoading(false);
    });
  }, []);

  if (!user) {
    return null;
  }

  const isSeller = user.role === "seller";
  const isBuyer = user.role === "buyer";

  // Calculate quick metrics
  const activeOrders = orders.filter(
    (o) => !["completed", "cancelled"].includes(o.status),
  );
  const completedOrders = orders.filter((o) => o.status === "completed");
  const pendingInquiries = inquiries.filter((i) => i.status === "open");

  const totalVolumeKobo = completedOrders.reduce(
    (sum, o) => sum + (Number(o.totalAmountKobo) || 0),
    0,
  );

  return (
    <RoleGuard allowedRoles={["buyer", "seller", "reviewer"]}>
      <PageContainer className="space-y-6 pt-4">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bubbledot text-xs text-white/50 tracking-wider">
                00 · CONTROL
              </span>
              <h1 className="text-2xl font-mono font-bold tracking-tight text-white sm:text-3xl">
                Welcome, {user.fullName}
              </h1>
              <Badge variant={isSeller ? "success" : isBuyer ? "brand" : "warning"}>
                {user.role.toUpperCase()}
              </Badge>
              {user.realm === "real" && (
                <Badge variant="brand">Real Account</Badge>
              )}
            </div>
            <p className="mt-1.5 text-xs sm:text-sm font-mono text-ink-600">
              {isSeller
                ? "Manage your studio orders, client quotes, and milestone releases."
                : isBuyer
                ? "Track your custom fashion orders, escrow milestones, and makers."
                : "Platform overview for review and dispute mediation."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSeller && (
              <>
                <Link
                  href="/orders/new"
                  className={buttonStyles({
                    variant: "white",
                    size: "sm",
                  })}
                >
                  + New Order Agreement
                </Link>
                <Link
                  href="/seller/track-record"
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  View Track Record
                </Link>
              </>
            )}
            {isBuyer && (
              <Link
                href="/sellers"
                className={buttonStyles({
                  variant: "white",
                  size: "sm",
                })}
              >
                Browse Sellers & Request Quotes
              </Link>
            )}
          </div>
        </div>

        {/* Quick Stats Grid: Bento cards with font-bubbledot display numerals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          <Card className="p-4 space-y-1 bg-surface-card border border-white/10 rounded-2xl">
            <p className="text-[11px] font-mono font-medium text-ink-500 uppercase tracking-wider">
              Active Orders
            </p>
            <p className="font-bubbledot text-3xl sm:text-4xl text-white">
              {loading ? "…" : String(activeOrders.length).padStart(2, "0")}
            </p>
            <p className="text-xs font-mono text-ink-600">In production or awaiting payment</p>
          </Card>

          <Card className="p-4 space-y-1 bg-surface-card border border-white/10 rounded-2xl">
            <p className="text-[11px] font-mono font-medium text-ink-500 uppercase tracking-wider">
              Completed Orders
            </p>
            <p className="font-bubbledot text-3xl sm:text-4xl text-white">
              {loading ? "…" : String(completedOrders.length).padStart(2, "0")}
            </p>
            <p className="text-xs font-mono text-ink-600">Delivered and released</p>
          </Card>

          <Link href="/inquiries" className="block transition-transform hover:-translate-y-0.5">
            <Card className="p-4 space-y-1 bg-surface-card border border-white/10 hover:border-accent-orange/50 transition-colors rounded-2xl">
              <p className="text-[11px] font-mono font-medium text-ink-500 uppercase tracking-wider">
                {isSeller ? "Client Inquiries" : "My Inquiries"}
              </p>
              <p className="font-bubbledot text-3xl sm:text-4xl text-accent-orange">
                {loading ? "…" : String(pendingInquiries.length).padStart(2, "0")}
              </p>
              <p className="text-xs font-mono text-accent-orange font-medium flex items-center gap-1">
                Open Inquiries & Chats <ChevronRight className="w-3 h-3" />
              </p>
            </Card>
          </Link>

          <Card className="p-4 space-y-1 bg-surface-card border border-white/10 rounded-2xl">
            <p className="text-[11px] font-mono font-medium text-ink-500 uppercase tracking-wider">
              {isSeller ? "Completed Volume" : "Escrow Volume"}
            </p>
            <p className="text-xl sm:text-2xl font-mono font-bold text-white">
              {loading ? "…" : formatCurrency(totalVolumeKobo, "NGN")}
            </p>
            <p className="text-xs font-mono text-ink-600">Simulated settlement</p>
          </Card>
        </div>

        {/* Main Content Bento Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 sm:gap-3">
          {/* Active Orders List */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-mono font-semibold text-white">
                Recent Orders
              </h2>
              <Link
                href="/orders"
                className="text-xs font-mono font-medium text-accent-orange hover:underline flex items-center gap-1"
              >
                View all orders <ChevronRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <Card className="text-xs font-mono text-ink-600 p-6">Loading orders…</Card>
            ) : orders.length === 0 ? (
              <Card className="text-center py-12 p-6 space-y-3 border-dashed border-white/10">
                <span className="font-bubbledot text-3xl text-white/30 block">00</span>
                <p className="text-sm font-mono font-medium text-white">No orders yet</p>
                <p className="text-xs font-mono text-ink-600 max-w-sm mx-auto">
                  {isSeller
                    ? "Create an order agreement or wait for clients to send inquiries."
                    : "Connect with a seller to begin your first order."}
                </p>
                {isBuyer && (
                  <div className="pt-2">
                    <Link
                      href="/sellers"
                      className={buttonStyles({ variant: "white", size: "sm" })}
                    >
                      Find Sellers
                    </Link>
                  </div>
                )}
              </Card>
            ) : (
              <div className="space-y-2">
                {orders.slice(0, 4).map((order) => (
                  <Link
                    key={order.id}
                    href={`/orders/${order.id}`}
                    className="block group"
                  >
                    <Card
                      tone="inner"
                      className="p-4 hover:bg-white transition-colors border border-black/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-black text-sm group-hover:text-black">
                            {order.title}
                          </span>
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <p className="text-[11px] font-mono text-black/60">
                          Ref: {order.reference} · Created {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-sm font-mono font-bold text-black">
                          {formatCurrency(order.totalAmountKobo, order.currency)}
                        </p>
                        <p className="text-[10px] font-mono text-black/50">
                          {order.agreement?.milestones.length || 0} milestone(s)
                        </p>
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-mono font-semibold text-white">
                Recent Inquiries
              </h2>
              <Link
                href="/inquiries"
                className="text-xs font-mono font-medium text-accent-orange hover:underline flex items-center gap-1"
              >
                Inquiries & Chats <ChevronRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <Card className="text-xs font-mono text-ink-600 p-6">Loading…</Card>
            ) : inquiries.length === 0 ? (
              <Card className="text-center py-10 p-6 space-y-2 border-dashed border-white/10">
                <span className="font-bubbledot text-2xl text-white/30 block">00</span>
                <p className="text-xs font-mono font-medium text-white">No inquiries yet</p>
                <p className="text-[11px] font-mono text-ink-600">
                  {isSeller
                    ? "Inquiries from prospective clients will appear here."
                    : "Requests you send to sellers will show here."}
                </p>
              </Card>
            ) : (
              <div className="space-y-2">
                {inquiries.slice(0, 3).map((inq) => (
                  <Link
                    key={inq.id}
                    href={`/inquiries/${inq.id}`}
                    className="block group"
                  >
                    <Card
                      tone="inner"
                      className="p-3.5 hover:bg-white transition-colors border border-black/5 space-y-1 rounded-xl"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-mono font-semibold text-black truncate max-w-[180px]">
                          {inq.itemTitle}
                        </p>
                        <Badge
                          variant={
                            inq.status === "open"
                              ? "brand"
                              : inq.status === "converted"
                              ? "success"
                              : "neutral"
                          }
                        >
                          {inq.status}
                        </Badge>
                      </div>
                      <p className="text-[11px] font-mono text-black/60">
                        {isSeller ? inq.buyer?.fullName || "Buyer" : inq.business?.name || "Seller"}
                      </p>
                    </Card>
                  </Link>
                ))}
              </div>
            )}

            {/* Quick Action Editorial Box */}
            <Card
              tone="dark"
              className="p-4 bg-surface-card border border-white/10 space-y-1.5 rounded-2xl"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-accent-orange" />
                <p className="text-xs font-mono font-semibold text-white uppercase tracking-wider">
                  {isSeller ? "Selling tip" : "Buyer protection"}
                </p>
              </div>
              <p className="text-xs font-mono text-ink-600 leading-relaxed">
                {isSeller
                  ? "Agree on clear milestone criteria and deadlines with your client before requesting funds to avoid disputes."
                  : "Only release milestone payments once you inspect and approve submitted progress evidence."}
              </p>
            </Card>
          </div>
        </div>
      </PageContainer>
    </RoleGuard>
  );
}
