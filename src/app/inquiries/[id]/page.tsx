"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { fetchInquiry, sendInquiryMessage } from "@/api/inquiries";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { Textarea } from "@/components/ui/Textarea";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { inquiryStatusBadge } from "@/lib/inquiryLabels";
import type { Inquiry } from "@/types";

function InquiryLoading() {
  return (
    <PageContainer className="py-10 sm:py-14">
      <Card className="text-sm text-ink-600" role="status">
        Loading conversation…
      </Card>
    </PageContainer>
  );
}

export default function InquiryDetailPage() {
  return (
    <Suspense fallback={<InquiryLoading />}>
      <RoleGuard>
        <InquiryDetailContent />
      </RoleGuard>
    </Suspense>
  );
}

function InquiryDetailContent() {
  const params = useParams<{ id: string }>();
  const { user } = useCurrentUser();

  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    fetchInquiry(params.id)
      .then((data) => {
        if (cancelled) return;
        setInquiry(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : "Failed to load inquiry",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [params.id, reloadToken]);

  // Scroll the thread itself; scrollIntoView would also move the page.
  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [inquiry?.messages]);

  async function sendReply() {
    const message = reply.trim();
    if (!message || !inquiry || sending) return;

    setSending(true);
    setSendError(null);

    try {
      const sent = await sendInquiryMessage(inquiry.id, message);
      setInquiry((current) =>
        current
          ? { ...current, messages: [...(current.messages ?? []), sent] }
          : current,
      );
      setReply("");
    } catch {
      // Keep the conversation and the draft so nothing is lost.
      setSendError("Your message was not sent. Try again.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <InquiryLoading />;
  }

  if (loadError || !inquiry) {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <Card className="space-y-4" role="alert">
          <h1 className="text-xl font-medium text-ink-900">
            Could not open this conversation
          </h1>
          <p className="text-sm text-ink-600">
            {loadError ?? "Inquiry not found"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setLoading(true);
                setReloadToken((token) => token + 1);
              }}
            >
              Try again
            </Button>
            <Link
              href="/inquiries"
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              Back to inquiries
            </Link>
          </div>
        </Card>
      </PageContainer>
    );
  }

  const isSeller = user?.role === "seller";
  const buyerName = inquiry.buyer?.fullName || "Buyer";
  const sellerName = inquiry.business?.name || "Seller";
  const otherParty = isSeller ? buyerName : sellerName;
  const status = inquiryStatusBadge(inquiry.status);
  const messages = inquiry.messages ?? [];

  const canReply =
    user?.id === inquiry.buyerId || user?.id === inquiry.sellerId;

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <header className="flex flex-col gap-6 border-b border-line pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-2.5">
          <Link
            href="/inquiries"
            className="inline-block text-xs font-medium text-ink-600 hover:text-ink-900"
          >
            ← Back to inquiries
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 break-words text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
              {inquiry.itemTitle}
            </h1>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
          <p className="text-sm text-ink-600">
            {buyerName} and {sellerName}
          </p>
        </div>

        {inquiry.orderId ? (
          <Link
            href={`/orders/${inquiry.orderId}`}
            className={buttonStyles({ variant: "outline" })}
          >
            View order
          </Link>
        ) : isSeller ? (
          <Link
            href={`/orders/new?inquiryId=${encodeURIComponent(inquiry.id)}`}
            className={buttonStyles()}
          >
            Create order agreement
          </Link>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start">
        <Card className="min-w-0 space-y-5">
          <h2 className="text-lg font-medium text-ink-900">Request</h2>
          <dl className="space-y-5 text-sm">
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                Details
              </dt>
              <dd className="mt-1 whitespace-pre-wrap break-words leading-6 text-ink-700">
                {inquiry.description}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                Target budget
              </dt>
              <dd className="mt-1 font-medium text-ink-900">
                {inquiry.targetBudgetKobo
                  ? formatCurrency(inquiry.targetBudgetKobo, "NGN")
                  : "Flexible"}
              </dd>
            </div>
            {inquiry.targetDeadline ? (
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                  Target date
                </dt>
                <dd className="mt-1 font-medium text-ink-900">
                  {formatDate(inquiry.targetDeadline)}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                Sent
              </dt>
              <dd className="mt-1 text-ink-700">
                {formatDate(inquiry.createdAt)}
              </dd>
            </div>
          </dl>
        </Card>

        <Card
          padding="none"
          className="flex h-[32rem] min-w-0 flex-col overflow-hidden"
        >
          <h2 className="border-b border-line px-5 py-4 text-lg font-medium text-ink-900 sm:px-6">
            Messages
          </h2>

          <div
            ref={threadRef}
            role="log"
            aria-label={`Conversation with ${otherParty}`}
            tabIndex={0}
            className="flex-1 space-y-4 overflow-y-auto px-5 py-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:px-6"
          >
            {messages.length === 0 ? (
              <p className="text-sm text-ink-600">
                No messages yet. Write the first one below.
              </p>
            ) : (
              messages.map((message) => {
                const isMine = message.senderId === user?.id;

                return (
                  <div
                    key={message.id}
                    className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                  >
                    <p
                      className={`max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] px-4 py-2.5 text-sm leading-6 ${
                        isMine
                          ? "bg-brand-700 text-white"
                          : "bg-surface-card text-ink-900"
                      }`}
                    >
                      {message.message}
                    </p>
                    <p className="mt-1 px-1 text-[11px] text-ink-500">
                      {isMine ? "You" : otherParty} ·{" "}
                      {formatDateTime(message.createdAt)}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {canReply ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendReply();
              }}
              className="space-y-3 border-t border-line p-4"
            >
              {sendError ? <Alert variant="error">{sendError}</Alert> : null}
              <div className="flex items-end gap-3">
                <div className="min-w-0 flex-1">
                  <Textarea
                    rows={1}
                    aria-label={`Message to ${otherParty}`}
                    placeholder={`Write to ${otherParty}…`}
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    className="min-h-11! resize-none! rounded-[22px]! py-2.5!"
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        void sendReply();
                      }
                    }}
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={sending || !reply.trim()}
                >
                  {sending ? "Sending…" : "Send"}
                </Button>
              </div>
            </form>
          ) : (
            <p className="border-t border-line px-5 py-4 text-sm text-ink-600 sm:px-6">
              Only the buyer and seller can write here.
            </p>
          )}
        </Card>
      </div>
    </PageContainer>
  );
}
