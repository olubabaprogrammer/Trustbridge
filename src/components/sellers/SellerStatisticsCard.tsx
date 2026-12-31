import { Badge } from "@/components/ui/Badge";
import { OnTimeBar } from "@/components/sellers/OnTimeBar";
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
    <div className="grid gap-x-10 gap-y-1 border-t border-line py-5 md:grid-cols-[12rem_minmax(0,1fr)]">
      <dt className="text-base leading-6 text-ink-600">{label}</dt>
      <dd className="min-w-0 text-pretty text-lg font-medium leading-6 tracking-[-0.02em] text-ink-900 [overflow-wrap:anywhere]">
        {value}
      </dd>
      {detail ? (
        <dd className="min-w-0 text-pretty text-sm leading-5 text-ink-600 md:col-start-2">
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
  const onTimeDetail = `${statistics.onTimeCount} on time, ${statistics.lateCount} late in this window.`;

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
          Track record
        </h2>
        <Badge variant={statistics.smallSample ? "warning" : "neutral"}>
          {statistics.smallSample ? "Small sample" : "Enough for a rate"}
        </Badge>
      </div>
      <p className="mt-1 text-base leading-6 text-ink-600">
        Sample: {statistics.sampleSize} completed{" "}
        {statistics.sampleSize === 1 ? "order" : "orders"} ·{" "}
        {formatDate(statistics.period.startDate)} to{" "}
        {formatDate(statistics.period.endDate)}
      </p>

      {/* A rate only leads when there are enough orders to give one. */}
      {statistics.smallSampleMessage ? (
        <p className="max-w-xl text-balance pb-8 pt-7 text-[32px] leading-[1.1] tracking-[-0.04em] text-ink-900 lg:text-[44px]">
          {statistics.smallSampleMessage}
        </p>
      ) : null}

      <dl>
        {statistics.smallSample ? (
          <StatRow
            label="On-time delivery"
            value={statistics.summaries.onTime}
            detail={onTimeDetail}
          />
        ) : (
          <div className="pb-8 pt-7">
            <dt className="text-base leading-6 text-ink-600">
              On-time delivery
            </dt>
            <dd>
              <span
                aria-hidden="true"
                className="mt-3 flex items-baseline gap-3 font-serif text-[75px] italic leading-none tracking-[-0.02em] text-ink-900 lg:text-[112px]"
              >
                {statistics.onTimeCount}
                <span className="font-sans text-2xl not-italic tracking-[-0.03em] text-ink-600">
                  of
                </span>
                {statistics.completedCount}
              </span>
              <span className="mt-5 block">
                <OnTimeBar
                  onTime={statistics.onTimeCount}
                  late={statistics.lateCount}
                />
              </span>
              <span className="mt-4 block text-pretty text-lg font-medium leading-6 tracking-[-0.02em] text-ink-900">
                {statistics.summaries.onTime}
              </span>
              <span className="mt-1 block text-sm leading-5 text-ink-600">
                {onTimeDetail}
              </span>
            </dd>
          </div>
        )}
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
