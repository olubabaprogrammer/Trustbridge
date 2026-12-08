import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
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
    <div className="border-t border-black/10 pt-3.5">
      <dt className="text-xs font-mono font-bold uppercase tracking-wider text-black">{label}</dt>
      <dd className="mt-1 text-sm font-mono text-black/90 font-medium">{value}</dd>
      {detail ? (
        <dd className="mt-0.5 text-[11px] font-mono text-black/60">{detail}</dd>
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
    <Card tone="inner" className="p-5 sm:p-6 space-y-4 bg-inner-card border border-black/5 rounded-2xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <span className="font-bubbledot text-xs text-black/50 block">01 · PERFORMANCE</span>
          <h2 className="text-lg font-mono font-bold text-black uppercase">
            Track record
          </h2>
          <p className="text-xs font-mono text-black/70">
            Sample: {statistics.sampleSize} completed{" "}
            {statistics.sampleSize === 1 ? "order" : "orders"} ·{" "}
            {formatDate(statistics.period.startDate)} to{" "}
            {formatDate(statistics.period.endDate)}
          </p>
        </div>
        <Badge variant={statistics.smallSample ? "warning" : "success"}>
          {statistics.smallSample ? "Small sample" : "Enough for a rate"}
        </Badge>
      </div>

      {statistics.smallSampleMessage ? (
        <p className="rounded-xl border border-warning-600/30 bg-warning-50 p-3 text-xs font-mono font-medium text-warning-700">
          {statistics.smallSampleMessage}
        </p>
      ) : null}

      <dl className="space-y-1">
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
    </Card>
  );
}
