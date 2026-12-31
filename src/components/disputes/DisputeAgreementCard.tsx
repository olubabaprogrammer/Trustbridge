import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { MilestoneStatusBadge } from "@/components/ui/MilestoneStatusBadge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Order } from "@/types";

export function DisputeAgreementCard({ order }: { order: Order }) {
  const milestones = order.agreement?.milestones ?? [];

  return (
    <Card tone="open" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">Agreement</h2>
        <Badge variant="neutral">
          {formatCurrency(order.totalAmountKobo, order.currency)}
        </Badge>
      </div>

      <dl className="grid gap-5 text-base">
        <div>
          <dt className="text-sm text-ink-600">Acceptance criteria</dt>
          <dd className="mt-0.5 text-ink-700">
            {order.agreement?.acceptanceCriteria ?? "No agreement yet."}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">Cancellation terms</dt>
          <dd className="mt-0.5 text-ink-700">
            {order.agreement?.cancellationTerms ?? "No cancellation terms yet."}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">Refund terms</dt>
          <dd className="mt-0.5 text-ink-700">
            {order.agreement?.refundTerms ?? "No refund terms yet."}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">Delivery deadline</dt>
          <dd className="mt-0.5 text-ink-700">
            {order.agreement?.deliveryDeadline
              ? formatDate(order.agreement.deliveryDeadline)
              : "No deadline yet."}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <h3 className="text-lg font-medium tracking-[-0.02em] text-ink-900">Milestones</h3>
        {milestones.length === 0 ? (
          <p className="text-sm text-ink-700">No milestones yet.</p>
        ) : (
          <ol className="divide-y divide-line border-t border-line">
            {milestones.map((milestone) => (
              <li
                key={milestone.id}
                className="py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-base font-medium text-ink-900">
                    {milestone.position}. {milestone.title}
                  </p>
                  <MilestoneStatusBadge status={milestone.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-600">
                  <span>
                    {formatCurrency(milestone.amountKobo, order.currency)}
                  </span>
                  <span>Due {formatDate(milestone.dueDate)}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}
