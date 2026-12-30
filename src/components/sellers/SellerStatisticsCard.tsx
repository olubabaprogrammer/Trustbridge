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
    <div className="space-y-1.5 py-4">
      <dt className="text-xs font-medium uppercase tracking-[0.06em] text-ink-500">
        {label}
      </dt>
      <dd className="text-sm font-medium leading-relaxed text-ink-900 break-words">
        {value}
      </dd>
      {detail ? (
        <dd className="text-xs leading-relaxed text-ink-500 break-words">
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
    <section className="min-w-0 space-y-5 rounded-[28px] border border-line bg-surface p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0 space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-500">
            Performance
          </p>
          <h2 className="text-lg font-medium tracking-[-0.02em] text-ink-900">
            Track record
          </h2>
          <p className="text-xs leading-relaxed text-ink-500">
            Sample: {statistics.sampleSize} completed{" "}
            {statistics.sampleSize === 1 ? "order" : "orders"} ·{" "}
            {formatDate(statistics.period.startDate)} to{" "}
            {formatDate(statistics.period.endDate)}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-line bg-surface-card px-3 py-1 text-[11px] font-medium text-ink-700">
          {statistics.smallSample ? "Small sample" : "Enough for a rate"}
        </span>
      </div>

      {statistics.smallSampleMessage ? (
        <p className="rounded-xl border border-line bg-surface-card px-4 py-3 text-xs leading-relaxed text-ink-700">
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
