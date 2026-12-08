import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type { Order, OrderPaymentLedger } from "@/types";
import {
  getMilestoneTitle,
  ledgerTypeLabels,
} from "@/components/orders/orderDetailHelpers";

export function OrderLedgerCard({
  order,
  ledger,
  ledgerError,
  onPaymentsRetry,
}: {
  order: Order;
  ledger: OrderPaymentLedger | null;
  ledgerError: string | null;
  onPaymentsRetry: () => void;
}) {
  return (
    <Card tone="inner" className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-black">
          Payment ledger
        </h2>
        <Badge variant="warning">Simulated</Badge>
      </div>

      {ledgerError ? (
        <div
          className="space-y-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2"
          role="alert"
        >
          <p className="text-xs font-medium text-red-700">
            {ledgerError}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={onPaymentsRetry}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {ledger ? (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-black/10 bg-white/60 p-3">
              <dt className="text-[11px] uppercase tracking-wider text-black/50">Held</dt>
              <dd className="mt-0.5 text-sm font-semibold text-black">
                {formatCurrency(ledger.summary.heldKobo, order.currency)}
              </dd>
            </div>
            <div className="rounded-xl border border-black/10 bg-white/60 p-3">
              <dt className="text-[11px] uppercase tracking-wider text-black/50">Released</dt>
              <dd className="mt-0.5 text-sm font-semibold text-black">
                {formatCurrency(
                  ledger.summary.releasedKobo,
                  order.currency,
                )}
              </dd>
            </div>
            <div className="rounded-xl border border-black/10 bg-white/60 p-3">
              <dt className="text-[11px] uppercase tracking-wider text-black/50">Refunded</dt>
              <dd className="mt-0.5 text-sm font-semibold text-black">
                {formatCurrency(
                  ledger.summary.refundedKobo,
                  order.currency,
                )}
              </dd>
            </div>
            <div className="rounded-xl border border-black/10 bg-white/60 p-3">
              <dt className="text-[11px] uppercase tracking-wider text-black/50">Funded</dt>
              <dd className="mt-0.5 text-sm font-semibold text-black">
                {formatCurrency(ledger.summary.fundedKobo, order.currency)}
              </dd>
            </div>
          </dl>

          {ledger.entries.length === 0 ? (
            <p className="text-sm text-black/70">
              No ledger entries yet. Funding will add the first entry.
            </p>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-xs uppercase tracking-wider text-black/50">
                    <th className="pb-2 pr-3 font-medium">Date</th>
                    <th className="pb-2 pr-3 font-medium">Type</th>
                    <th className="pb-2 pr-3 font-medium">Milestone</th>
                    <th className="pb-2 text-right font-medium">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.entries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-line last:border-0"
                    >
                      <td className="py-2 pr-3 text-xs text-ink-500">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="py-2 pr-3 font-medium text-ink-900">
                        {ledgerTypeLabels[entry.type]}
                      </td>
                      <td className="py-2 pr-3 text-ink-700">
                        {entry.milestoneId
                          ? getMilestoneTitle(order, entry.milestoneId) ??
                            entry.milestoneId
                          : "Order balance"}
                      </td>
                      <td className="py-2 text-right font-medium text-ink-900">
                        {formatCurrency(
                          entry.amountKobo,
                          order.currency,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : !ledgerError ? (
        <p className="text-sm text-ink-700" role="status">
          Loading ledger…
        </p>
      ) : null}

      <p className="rounded-lg border border-warning-600/20 bg-warning-50 px-3 py-2 text-xs font-medium text-warning-700">
        Simulated payment, no real money.
      </p>
    </Card>
  );
}
