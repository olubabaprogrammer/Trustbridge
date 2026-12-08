"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getSellerTrackRecord } from "@/api/sellers";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import type {
  SellerTrackRecord,
  SellerTrackRecordEvent,
} from "@/types/sellers";

type LoadState = "loading" | "ready" | "error";

const kindLabels: Record<SellerTrackRecordEvent["kind"], string> = {
  completed: "Completed",
  cancelled: "Cancelled",
  dispute: "Dispute outcome",
};

const countLabels: Record<string, string> = {
  completed: "completed total",
  on_time: "on-time total",
  resolved_dispute: "resolved-dispute total",
};

function eventDetailRows(event: SellerTrackRecordEvent) {
  const rows: Array<{ label: string; value: string }> = [];

  if (event.timing) {
    rows.push({
      label: "Timing",
      value: event.timing === "on_time" ? "On time" : "Late",
    });
  }

  if (event.deadlineDate) {
    rows.push({ label: "Deadline", value: formatDate(event.deadlineDate) });
  }

  if (event.deliveredDate) {
    rows.push({
      label: "Seller delivered",
      value: formatDate(event.deliveredDate),
    });
  }

  if (event.completedDate) {
    rows.push({
      label: "Buyer confirmed",
      value: formatDate(event.completedDate),
    });
  }

  if (event.cancelledBy) {
    rows.push({
      label: "Cancelled by",
      value: event.cancelledBy === "buyer" ? "Buyer" : "Seller",
    });
  }

  if (event.fromStatus) {
    rows.push({ label: "From status", value: event.fromStatus });
  }

  if (event.disputeOutcome) {
    rows.push({ label: "Dispute outcome", value: event.disputeOutcome });
  }

  return rows;
}

export function TrackRecordView({
  sellerId,
  reviewer = false,
}: {
  sellerId?: string;
  reviewer?: boolean;
}) {
  const [record, setRecord] = useState<SellerTrackRecord | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getSellerTrackRecord(sellerId)
      .then((data) => {
        if (cancelled) {
          return;
        }

        setRecord(data);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setErrorMessage(
          error instanceof ApiError
            ? error.message
            : "Try again. The track record could not load. Check your connection and retry.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken, sellerId]);

  if (loadState === "loading") {
    return (
      <PageContainer className="py-10">
        <Card tone="dark" className="p-6 text-sm text-white/60" role="status">
          Loading track record…
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "error" || !record) {
    return (
      <PageContainer width="narrow" className="py-10">
        <Card tone="dark" className="space-y-4 border-red-500/30 p-6">
          <h1 className="text-xl font-semibold text-white">
            Could not load the track record
          </h1>
          <p className="text-sm text-white/60">{errorMessage}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setLoadState("loading");
                setErrorMessage(null);
                setReloadToken((token) => token + 1);
              }}
            >
              Try again
            </Button>
            <Link
              href="/orders"
              className={buttonStyles({ variant: "ghost" })}
            >
              Back to orders
            </Link>
          </div>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6 py-10 sm:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/orders"
            className="text-xs font-medium uppercase tracking-wider text-white/60 hover:text-white"
          >
            Back to orders
          </Link>
          <h1 className="font-bubbledot text-3xl tracking-tight text-white sm:text-4xl">
            {reviewer ? "Seller track record" : "My track record"}
          </h1>
          <p className="text-sm text-white/70">
            {record.seller.sellerName} · {formatDate(record.window.startDate)}{" "}
            to {formatDate(record.window.endDate)}
          </p>
          <p className="max-w-3xl text-sm leading-6 text-white/60">
            Every event says whether it counted in public statistics and why.
            This private view is visible only to the seller and reviewers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {record.seller.businessId ? (
            <Link
              href={`/sellers/${record.seller.businessId}`}
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              Public profile
            </Link>
          ) : null}
          <Badge variant="warning">Private view</Badge>
        </div>
      </div>

      {record.events.length === 0 ? (
        <Card tone="dark" className="p-6">
          <p className="text-sm text-white/60">
            No track-record events yet. Completed, cancelled and resolved
            dispute outcomes will appear here.
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {record.events.map((event) => (
            <li key={event.id}>
              <Card tone="dark" className="space-y-3 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="brand">{kindLabels[event.kind]}</Badge>
                      <Badge
                        variant={
                          event.countedInPublicStats ? "success" : "neutral"
                        }
                      >
                        {event.countedInPublicStats
                          ? "Counted publicly"
                          : "Not counted publicly"}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-white/50">
                      {event.orderReference ?? "Unknown order"}
                    </p>
                    <h2 className="text-base font-semibold text-white">
                      {event.orderTitle ?? "Order details unavailable"}
                    </h2>
                  </div>
                  <p className="font-bubbledot text-xl text-white">
                    {event.orderValueKobo === null
                      ? "Amount unavailable"
                      : formatCurrency(event.orderValueKobo)}
                  </p>
                </div>

                <p className="text-sm leading-6 text-white/70">
                  {event.reason}
                </p>

                <dl className="grid gap-3 border-t border-white/10 pt-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-white/50">Event occurred</dt>
                    <dd className="mt-0.5 text-white/90">
                      {formatDateTime(event.occurredAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-white/50">Recorded</dt>
                    <dd className="mt-0.5 text-white/90">
                      {formatDateTime(event.recordedAt)}
                    </dd>
                  </div>
                  {eventDetailRows(event).map((row) => (
                    <div key={row.label}>
                      <dt className="text-[11px] uppercase tracking-wider text-white/50">{row.label}</dt>
                      <dd className="mt-0.5 text-white/90">{row.value}</dd>
                    </div>
                  ))}
                </dl>

                <p className="text-xs text-white/50">
                  Counts toward:{" "}
                  {event.countsToward.length > 0
                    ? event.countsToward
                        .map((count) => countLabels[count] ?? count)
                        .join(", ")
                    : "no public statistic"}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
