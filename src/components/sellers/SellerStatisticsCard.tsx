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
    <div className="border-t border-line pt-4">
      <dt className="text-sm font-medium text-ink-900">{label}</dt>
      <dd className="mt-1 text-sm text-ink-700">{value}</dd>
      {detail ? (
        <dd className="mt-1 text-xs text-ink-500">{detail}</dd>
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
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-ink-900">
            Track record
          </h2>
          <p className="text-sm text-ink-700">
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
        <p className="rounded-lg border border-warning-600/20 bg-warning-50 p-3 text-sm font-medium text-warning-700">
          {statistics.smallSampleMessage}
        </p>
      ) : null}

      <dl className="space-y-4">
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
