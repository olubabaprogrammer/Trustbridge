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
        <Card tone="dark" className="p-6 text-sm text-ink-600" role="status">
          Loading track record…
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "error" || !record) {
    return (
      <PageContainer width="narrow" className="py-10">
        <Card tone="dark" className="space-y-4 border-danger-600/30 p-6">
          <h1 className="text-xl font-medium text-ink-900">
            Could not load the track record
          </h1>
          <p className="text-sm text-ink-600">{errorMessage}</p>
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
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
        <div className="space-y-2">
          <Link
            href="/orders"
            className="inline-block text-xs font-medium text-ink-600 hover:text-ink-900"
          >
            ← Back to orders
          </Link>
          <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
            {reviewer ? "Seller track record" : "My track record"}
          </h1>
          <p className="text-sm text-ink-600">
            {record.seller.sellerName} · {formatDate(record.window.startDate)}{" "}
            to {formatDate(record.window.endDate)}
          </p>
          <p className="max-w-3xl text-sm leading-6 text-ink-600">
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
          <p className="text-sm text-ink-600">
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
                    <p className="text-xs text-ink-600">
                      {event.orderReference ?? "Unknown order"}
                    </p>
                    <h2 className="text-base font-medium text-ink-900">
                      {event.orderTitle ?? "Order details unavailable"}
                    </h2>
                  </div>
                  <p className="text-xl text-ink-900">
                    {event.orderValueKobo === null
                      ? "Amount unavailable"
                      : formatCurrency(event.orderValueKobo)}
                  </p>
                </div>

                <p className="text-sm leading-6 text-ink-600">
                  {event.reason}
                </p>

                <dl className="grid gap-3 border-t border-line pt-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">Event occurred</dt>
                    <dd className="mt-0.5 text-ink-900/90">
                      {formatDateTime(event.occurredAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">Recorded</dt>
                    <dd className="mt-0.5 text-ink-900/90">
                      {formatDateTime(event.recordedAt)}
                    </dd>
                  </div>
                  {eventDetailRows(event).map((row) => (
                    <div key={row.label}>
                      <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">{row.label}</dt>
                      <dd className="mt-0.5 text-ink-900/90">{row.value}</dd>
                    </div>
                  ))}
                </dl>

                <p className="text-xs text-ink-600">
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
