"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, useRef } from "react";
import { fetchInquiry, sendInquiryMessage } from "@/api/inquiries";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { Textarea } from "@/components/ui/Textarea";
import { formatCurrency } from "@/lib/format";
import type { Inquiry } from "@/types";

function InquiryLoading() {
  return (
    <PageContainer className="pt-6">
      <Card tone="dark" className="p-6 text-xs font-mono text-ink-600">Loading conversation…</Card>
    </PageContainer>
  );
}

export default function InquiryDetailPage() {
  return (
    <Suspense fallback={<InquiryLoading />}>
      <InquiryDetailContent />
    </Suspense>
  );
}

function InquiryDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useCurrentUser();

  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!params.id) return;
    fetchInquiry(params.id)
      .then((data) => {
        setInquiry(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load inquiry");
        setLoading(false);
      });
  }, [params.id]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [inquiry?.messages]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim() || !inquiry) return;

    setSending(true);
    try {
      const newMsg = await sendInquiryMessage(inquiry.id, reply.trim());
      setInquiry((prev) =>
        prev
          ? {
              ...prev,
              messages: [...(prev.messages || []), newMsg],
            }
          : prev,
      );
      setReply("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <InquiryLoading />;
  }

  if (error || !inquiry) {
    return (
      <PageContainer width="narrow" className="pt-6">
        <Card tone="dark" className="p-6 space-y-4 border-danger-600/30">
          <h1 className="text-xl font-mono font-bold text-white uppercase">Conversation Unavailable</h1>
          <p className="text-xs font-mono text-danger-600">{error || "Inquiry not found"}</p>
          <Button variant="outline" size="sm" onClick={() => router.push("/inquiries")}>
            Back to inquiries
          </Button>
        </Card>
      </PageContainer>
    );
  }

  const isSeller = user?.role === "seller";
  const otherParty = isSeller
    ? inquiry.buyer?.fullName || "Buyer"
    : inquiry.business?.name || "Seller";

  const createOrderUrl = `/orders/new?inquiryId=${inquiry.id}&buyerId=${inquiry.buyerId}&title=${encodeURIComponent(
    inquiry.itemTitle,
  )}&description=${encodeURIComponent(inquiry.description)}&amount=${
    inquiry.targetBudgetKobo ? inquiry.targetBudgetKobo / 100 : ""
  }`;

  return (
    <PageContainer className="space-y-6 pt-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <Link
            href="/inquiries"
            className="text-xs font-mono font-medium text-accent-orange hover:underline mb-1 inline-block"
          >
            ← Back to all inquiries
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-mono font-bold tracking-tight text-white uppercase">
              {inquiry.itemTitle}
            </h1>
            <Badge variant="brand">{inquiry.status}</Badge>
          </div>
          <p className="text-xs font-mono text-ink-600 mt-1">
            Discussion between <strong className="text-white">{inquiry.buyer?.fullName || "Buyer"}</strong> and{" "}
            <strong className="text-white">{inquiry.business?.name || "Seller"}</strong>
          </p>
        </div>

        {isSeller && (
          <div className="flex items-center gap-2">
            {inquiry.orderId ? (
              <Link
                href={`/orders/${inquiry.orderId}`}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                View Linked Order →
              </Link>
            ) : (
              <Link
                href={createOrderUrl}
                className={buttonStyles({ variant: "white", size: "sm" })}
              >
                Create Order Agreement
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-3">
        {/* Inquiry Specs Card */}
        <Card tone="inner" className="p-5 h-fit space-y-3.5 md:col-span-1 border border-black/5 bg-inner-card rounded-2xl">
          <span className="text-xs text-black/50 block">DETAILS</span>
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-black">
            Request Specifications
          </h2>
          <div>
            <p className="text-[10px] font-mono uppercase text-black/50 font-bold">Item Requirements</p>
            <p className="text-xs font-mono text-black font-medium whitespace-pre-wrap mt-0.5">
              {inquiry.description}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase text-black/50 font-bold">Target Budget</p>
            <p className="text-sm font-mono text-black font-bold">
              {inquiry.targetBudgetKobo
                ? formatCurrency(inquiry.targetBudgetKobo, "NGN")
                : "Flexible"}
            </p>
          </div>
          {inquiry.targetDeadline && (
            <div>
              <p className="text-[10px] font-mono uppercase text-black/50 font-bold">Target Deadline</p>
              <p className="text-xs font-mono text-black font-medium">
                {new Date(inquiry.targetDeadline).toLocaleDateString()}
              </p>
            </div>
          )}
          <div className="pt-2 border-t border-black/10 text-[11px] font-mono text-black/60">
            Created on {new Date(inquiry.createdAt).toLocaleDateString()}
          </div>
        </Card>

        {/* Chat / Message thread */}
        <Card tone="dark" className="flex flex-col h-[520px] md:col-span-2 p-0 overflow-hidden bg-surface-card border border-white/10 rounded-2xl">
          <div className="p-4 border-b border-white/10 bg-white/5 font-mono text-xs text-white font-semibold flex items-center justify-between">
            <span>Direct Inquiry Chat</span>
            <span className="text-[10px] font-mono text-ink-500 uppercase tracking-wider">Encrypted in-platform</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-black/40">
            {(!inquiry.messages || inquiry.messages.length === 0) ? (
              <p className="text-center text-xs font-mono text-ink-500 my-10">
                No messages yet. Send a message to start negotiating details!
              </p>
            ) : (
              inquiry.messages.map((msg) => {
                const isMe = msg.senderId === user?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs font-mono leading-relaxed ${
                        isMe
                          ? "bg-accent-orange text-white rounded-br-none"
                          : "bg-surface-card border border-white/10 text-white rounded-bl-none"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.message}</p>
                    </div>
                    <span className="text-[10px] font-mono text-ink-500 mt-1 px-1">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={chatBottomRef} />
          </div>

          <form onSubmit={handleSendMessage} className="p-3 border-t border-white/10 bg-surface-card flex gap-2">
            <Textarea
              rows={1}
              placeholder={`Write a message to ${otherParty}…`}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              className="resize-none text-xs font-mono min-h-[40px] py-2 bg-black border-white/10 text-white"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage(e);
                }
              }}
            />
            <Button
              type="submit"
              disabled={sending || !reply.trim()}
              variant="white"
              size="sm"
              className="self-end"
            >
              {sending ? "…" : "Send"}
            </Button>
          </form>
        </Card>
      </div>
    </PageContainer>
  );
}
