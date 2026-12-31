import { Badge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/format";
import type { PublicSellerStatistics } from "@/types/sellers";

function StatRow({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="text-sm leading-6 text-ink-600">{label}</dt>
      <dd className="min-w-0 break-words text-base font-medium leading-6 tracking-[-0.01em] text-ink-900">
        {value}
      </dd>
      {detail ? (
        <dd className="min-w-0 break-words text-sm leading-6 text-ink-600 sm:col-start-2">
          {detail}
        </dd>
      ) : null}
    </div>
  );
}

export function SellerStatisticsCard({
  statistics,
}: {
  statistics: PublicSellerStatistics;
}) {
  return (
    <section className="min-w-0 rounded-[28px] border border-line bg-surface px-5 pb-2 pt-6 sm:px-8 sm:pt-8">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 pb-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-700">
            Track record
          </h2>
          <p className="text-sm leading-6 text-ink-600">
            Sample: {statistics.sampleSize} completed{" "}
            {statistics.sampleSize === 1 ? "order" : "orders"} ·{" "}
            {formatDate(statistics.period.startDate)} to{" "}
            {formatDate(statistics.period.endDate)}
          </p>
        </div>
        <Badge variant={statistics.smallSample ? "warning" : "neutral"}>
          {statistics.smallSample ? "Small sample" : "Enough for a rate"}
        </Badge>
      </div>

      {statistics.smallSampleMessage ? (
        <p className="mb-2 rounded-[20px] bg-surface-card px-4 py-3 text-sm leading-6 text-ink-700">
          {statistics.smallSampleMessage}
        </p>
      ) : null}

      <dl className="divide-y divide-line">
        <StatRow
          label="On-time delivery"
          value={statistics.summaries.onTime}
          detail={`${statistics.onTimeCount} on time, ${statistics.lateCount} late in this window.`}
        />
        <StatRow
          label="Completed orders"
          value={statistics.summaries.completedOrders}
          detail="Only buyer-confirmed deliveries count."
        />
        <StatRow
          label="Resolved disputes"
          value={statistics.summaries.disputes}
          detail="Withdrawn disputes are private and excluded."
        />
        <StatRow
          label="Largest completed order"
          value={statistics.largestOrderBand ?? "No completed-order value yet"}
          detail="Shown as a band, never a per-order amount."
        />
        <StatRow
          label="All-time completed"
          value={statistics.allTimeCompleted.label}
          detail="All time is separate from the 12-month window."
        />
      </dl>
    </section>
  );
}
