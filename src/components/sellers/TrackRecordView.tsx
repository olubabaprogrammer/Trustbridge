"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getSellerTrackRecord } from "@/api/sellers";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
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
      <PageContainer className="space-y-8 py-10 sm:py-14">
        <Skeleton className="h-10 w-3/5 max-w-md" />
        <SkeletonRows label="Loading track record…" rows={4} />
      </PageContainer>
    );
  }

  if (loadState === "error" || !record) {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <ErrorPanel
          title="Could not load the track record"
          headingLevel="h1"
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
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
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                Back to orders
              </Link>
            </>
          }
        >
          {errorMessage}
        </ErrorPanel>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <PageHeader
        title={reviewer ? "Seller track record" : "My track record"}
        back={{ href: "/orders", label: "Back to orders" }}
        actions={
          record.seller.businessId ? (
            <Link
              href={`/sellers/${record.seller.businessId}`}
              className={buttonStyles({ variant: "outline", size: "lg" })}
            >
              Public profile
            </Link>
          ) : null
        }
      >
        <p>
          {record.seller.sellerName} · {formatDate(record.window.startDate)} to{" "}
          {formatDate(record.window.endDate)}
        </p>
        <p className="text-sm leading-6">
          Every event says whether it counted in public statistics and why. This
          private view is visible only to the seller and reviewers.
        </p>
      </PageHeader>

      {record.events.length === 0 ? (
        <div className="space-y-2 rounded-[28px] border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-lg font-medium tracking-[-0.02em] text-ink-900">
            No track-record events yet
          </h2>
          <p className="max-w-xl text-sm leading-6 text-ink-600">
            Completed, cancelled and resolved dispute outcomes will appear here.
          </p>
        </div>
      ) : (
        <ol className="rounded-[28px] border border-line bg-surface px-5 sm:px-8">
          {record.events.map((event, index) => (
            <li
              key={event.id}
              className="grid gap-x-8 gap-y-2 md:grid-cols-[8rem_minmax(0,1fr)]"
            >
              <p className="pt-6 text-sm leading-6 text-ink-600 tabular-nums">
                {formatDate(event.occurredAt)}
              </p>

              <div className="relative min-w-0 space-y-3 pb-7 md:border-l md:border-line md:pl-8 md:pt-6">
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute -left-[5px] top-8 hidden h-[9px] w-[9px] rounded-full md:block",
                    event.countedInPublicStats
                      ? "bg-brand-600"
                      : "border border-field bg-surface",
                  )}
                />
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                  <div className="min-w-0">
                    <h2 className="text-lg font-medium tracking-[-0.02em] text-ink-900 [overflow-wrap:anywhere]">
                      {event.orderTitle ?? "Order details unavailable"}
                    </h2>
                    <p className="text-sm text-ink-600">
                      {event.orderReference ?? "Unknown order"}
                    </p>
                  </div>
                  <p className="text-lg font-medium tracking-[-0.02em] text-ink-900 tabular-nums">
                    {event.orderValueKobo === null
                      ? "Amount unavailable"
                      : formatCurrency(event.orderValueKobo)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{kindLabels[event.kind]}</Badge>
                  <Badge
                    variant={event.countedInPublicStats ? "success" : "neutral"}
                  >
                    {event.countedInPublicStats
                      ? "Counted publicly"
                      : "Not counted publicly"}
                  </Badge>
                </div>

                <p className="max-w-2xl text-sm leading-6 text-ink-700">
                  {event.reason}
                </p>

                <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                  {[
                    ...eventDetailRows(event),
                    {
                      label: "Event occurred",
                      value: formatDateTime(event.occurredAt),
                    },
                    {
                      label: "Recorded",
                      value: formatDateTime(event.recordedAt),
                    },
                    {
                      label: "Counts toward",
                      value:
                        event.countsToward.length > 0
                          ? event.countsToward
                              .map((count) => countLabels[count] ?? count)
                              .join(", ")
                          : "no public statistic",
                    },
                  ].map((row) => (
                    <div key={row.label}>
                      <dt className="text-ink-600">{row.label}</dt>
                      <dd className="text-ink-900">{row.value}</dd>
                    </div>
                  ))}
                </dl>

                {index < record.events.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-px bg-line md:left-8"
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </PageContainer>
  );
}
