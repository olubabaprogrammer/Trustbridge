"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchInquiries } from "@/api/inquiries";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { formatCurrency } from "@/lib/format";
import type { Inquiry } from "@/types";

export default function InquiriesPage() {
  const { user } = useCurrentUser();
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchInquiries()
      .then((data) => {
        setInquiries(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load inquiries");
        setLoading(false);
      });
  }, []);

  const isSeller = user?.role === "seller";

  return (
    <PageContainer className="space-y-6 pt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="space-y-1">
          <p className="text-xs font-mono font-medium text-accent-orange uppercase tracking-wider">
            Direct communication
          </p>
          <h1 className="text-3xl font-mono font-bold tracking-tight text-white uppercase">
            {isSeller ? "Client Inquiries & Orders" : "My Inquiries & Quotes"}
          </h1>
          <p className="text-xs sm:text-sm font-mono leading-relaxed text-ink-600">
            {isSeller
              ? "Messages and custom order requests sent by prospective buyers."
              : "Track your quotes, inquiries, and conversations with fashion makers."}
          </p>
        </div>
      </div>

      {loading ? (
        <Card tone="dark" className="p-6 text-xs font-mono text-ink-600">Loading inquiries…</Card>
      ) : error ? (
        <Card tone="dark" className="p-6 text-xs font-mono text-danger-600 border-danger-600/30">{error}</Card>
      ) : inquiries.length === 0 ? (
        <Card tone="dark" className="text-center py-12 p-6 space-y-3 border-dashed border-white/10">
          <span className="font-bubbledot text-3xl text-white/30 block">00</span>
          <p className="text-sm font-mono font-semibold text-white">No inquiries yet</p>
          <p className="text-xs font-mono text-ink-600 max-w-md mx-auto">
            {isSeller
              ? "When buyers send order requests or quote inquiries from your seller profile, they will appear here."
              : "You haven't requested any custom orders or quotes yet. Visit the Sellers directory to find makers!"}
          </p>
          {!isSeller && (
            <div className="pt-2">
              <Link
                href="/sellers"
                className={buttonStyles({ variant: "white", size: "sm" })}
              >
                Browse Sellers
              </Link>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-2 sm:space-y-3">
          {inquiries.map((inq) => {
            const counterpartName = isSeller
              ? inq.buyer?.fullName || "Buyer"
              : inq.business?.name || "Seller";
            const lastMsg = inq.messages && inq.messages.length > 0
              ? inq.messages[inq.messages.length - 1]
              : null;

            return (
              <Link
                key={inq.id}
                href={`/inquiries/${inq.id}`}
                className="block group"
              >
                <Card
                  tone="inner"
                  className="p-5 hover:bg-white transition-all border border-black/5 rounded-2xl space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-black text-sm">
                          {inq.itemTitle}
                        </span>
                        <Badge
                          variant={
                            inq.status === "open"
                              ? "brand"
                              : inq.status === "converted"
                              ? "success"
                              : "neutral"
                          }
                        >
                          {inq.status === "converted" ? "Order Created" : inq.status}
                        </Badge>
                      </div>
                      <p className="text-xs font-mono text-black/60">
                        With <strong className="text-black font-semibold">{counterpartName}</strong> ·{" "}
                        {new Date(inq.createdAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      {inq.targetBudgetKobo ? (
                        <span className="text-sm font-mono font-bold text-black">
                          Target: {formatCurrency(inq.targetBudgetKobo, "NGN")}
                        </span>
                      ) : (
                        <span className="text-xs font-mono text-black/50">Budget flexible</span>
                      )}
                    </div>
                  </div>

                  {lastMsg && (
                    <div className="mt-2 pt-2 border-t border-black/10 text-xs font-mono text-black/70 line-clamp-1">
                      <span className="font-bold text-black">
                        {lastMsg.senderId === user?.id ? "You: " : `${counterpartName}: `}
                      </span>
                      {lastMsg.message}
                    </div>
                  )}
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
