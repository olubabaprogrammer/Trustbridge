"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchInquiries } from "@/api/inquiries";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { OpenRowsSkeleton } from "@/components/ui/Skeleton";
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
    <PageContainer className="space-y-10 lg:space-y-14">
      <PageHeader title={isSeller ? "Client inquiries" : "My inquiries"}>
        <p>
          {isSeller
            ? "Messages and custom order requests from buyers."
            : "Your quote requests and conversations with sellers."}
        </p>
      </PageHeader>

      {loadState === "loading" ? (
        <OpenRowsSkeleton label="Loading inquiries…" rows={3} />
      ) : null}

      {loadState === "error" ? (
        <ErrorPanel
          title="Could not load inquiries"
          actions={
            <Button variant="outline" size="lg" onClick={() => {
              setLoadState("loading");
              setReloadToken((token) => token + 1);
            }}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </ErrorPanel>
      ) : null}

      {loadState === "ready" && inquiries.length === 0 ? (
        <Card tone="inner" className="space-y-3">
          <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">No inquiries yet</h2>
          <p className="max-w-xl text-sm text-ink-600">
            {isSeller
              ? "Requests sent from your seller profile will appear here."
              : "Request a quote from a seller to start a conversation."}
          </p>
          {user?.role === "buyer" ? (
            <Link href="/sellers" className={buttonStyles({ size: "lg" })}>
              Browse sellers
            </Link>
          ) : null}
        </Card>
      ) : null}

      {loadState === "ready" && inquiries.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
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
                  className="-mx-3 block space-y-1.5 rounded-[20px] px-3 py-6 transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 break-words text-lg font-medium tracking-[-0.02em] text-ink-900">
                      {inquiry.itemTitle}
                    </h2>
                    <Badge variant={status.variant} className="shrink-0">
                      {status.label}
                    </Badge>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <p className="text-sm text-ink-600">
                      {otherParty} · {formatDate(inquiry.createdAt)}
                    </p>
                    <p className="shrink-0 text-base font-medium text-ink-900 tabular-nums">
                      {inquiry.targetBudgetKobo
                        ? formatCurrency(inquiry.targetBudgetKobo, "NGN")
                        : "Flexible budget"}
                    </p>
                  </div>
                  {lastMessage ? (
                    <p className="line-clamp-1 text-base text-ink-600">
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
