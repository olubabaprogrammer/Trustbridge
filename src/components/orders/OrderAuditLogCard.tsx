import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatDateTime } from "@/lib/format";
import type { AuditLogEntry, Order } from "@/types";
import {
  getMilestoneTitle,
  roleLabels,
} from "@/components/orders/orderDetailHelpers";

export function OrderAuditLogCard({
  order,
  auditLog,
  userNames,
}: {
  order: Order;
  auditLog: AuditLogEntry[];
  userNames: Map<string, string>;
}) {
  return (
    <Card tone="dark" className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">
          Audit log
        </h2>
        <Badge variant="neutral">{auditLog.length} entries</Badge>
      </div>

      {auditLog.length === 0 ? (
        <p className="text-sm text-white/60">No audit entries yet.</p>
      ) : (
        <ol className="space-y-5 border-l border-white/15 pl-5">
          {auditLog.map((entry) => (
            <li key={entry.id} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-[1.6rem] h-2.5 w-2.5 rounded-full border-2 border-black bg-[#F64302]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-white">
                  {entry.description}
                </p>
                <Badge variant="neutral">
                  {roleLabels[entry.actorRole]}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-white/50">
                {userNames.get(entry.actorId) ?? entry.actorId} ·{" "}
                {formatDateTime(entry.createdAt)}
                {entry.milestoneId
                  ? ` · ${getMilestoneTitle(order, entry.milestoneId) ?? entry.milestoneId}`
                  : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
