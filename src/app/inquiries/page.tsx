"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchInquiries } from "@/api/inquiries";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { formatCurrency, formatDate } from "@/lib/format";
import { inquiryStatusBadge } from "@/lib/inquiryLabels";
import type { Inquiry } from "@/types";

type LoadState = "loading" | "ready" | "error";

export default function InquiriesPage() {
  return (
    <RoleGuard>
      <InquiriesContent />
    </RoleGuard>
  );
}

function InquiriesContent() {
  const { user } = useCurrentUser();
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetchInquiries()
      .then((data) => {
        if (cancelled) return;
        setInquiries(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const isSeller = user?.role === "seller";

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <header className="space-y-2.5 border-b border-line pb-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
          Inquiries
        </p>
        <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
          {isSeller ? "Client inquiries" : "My inquiries"}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-600">
          {isSeller
            ? "Messages and custom order requests from buyers."
            : "Your quote requests and conversations with sellers."}
        </p>
      </header>

      {loadState === "loading" ? (
        <Card className="text-sm text-ink-600" role="status">
          Loading inquiries…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <div
          role="alert"
          className="space-y-3 rounded-[28px] border border-danger-600 bg-danger-50 p-6 text-danger-700"
        >
          <h2 className="text-sm font-medium">Could not load inquiries</h2>
          <p className="text-xs">Check your connection and try again.</p>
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
        </div>
      ) : null}

      {loadState === "ready" && inquiries.length === 0 ? (
        <Card tone="inner" className="space-y-3">
          <h2 className="text-lg font-medium text-ink-900">No inquiries yet</h2>
          <p className="max-w-xl text-sm text-ink-600">
            {isSeller
              ? "Requests sent from your seller profile will appear here."
              : "Request a quote from a seller to start a conversation."}
          </p>
          {user?.role === "buyer" ? (
            <Link href="/sellers" className={buttonStyles({ size: "sm" })}>
              Browse sellers
            </Link>
          ) : null}
        </Card>
      ) : null}

      {loadState === "ready" && inquiries.length > 0 ? (
        <ul className="divide-y divide-line border-b border-line">
          {inquiries.map((inquiry) => {
            const otherParty = isSeller
              ? inquiry.buyer?.fullName || "Buyer"
              : inquiry.business?.name || "Seller";
            const lastMessage = inquiry.messages?.at(-1);
            const status = inquiryStatusBadge(inquiry.status);

            return (
              <li key={inquiry.id}>
                <Link
                  href={`/inquiries/${inquiry.id}`}
                  className="block space-y-2 py-5 transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:px-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 break-words text-base font-medium text-ink-900">
                      {inquiry.itemTitle}
                    </h2>
                    <Badge variant={status.variant} className="shrink-0">
                      {status.label}
                    </Badge>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <p className="text-xs text-ink-600">
                      {otherParty} · {formatDate(inquiry.createdAt)}
                    </p>
                    <p className="shrink-0 text-sm font-medium text-ink-900 tabular-nums">
                      {inquiry.targetBudgetKobo
                        ? formatCurrency(inquiry.targetBudgetKobo, "NGN")
                        : "Flexible budget"}
                    </p>
                  </div>
                  {lastMessage ? (
                    <p className="line-clamp-1 text-sm text-ink-600">
                      <span className="font-medium text-ink-900">
                        {lastMessage.senderId === user?.id ? "You" : otherParty}
                        :
                      </span>{" "}
                      {lastMessage.message}
                    </p>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </PageContainer>
  );
}
