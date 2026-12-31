import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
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
    <Card tone="open" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
          Payment ledger
        </h2>
        <Badge variant="warning">Simulated</Badge>
      </div>

      {ledgerError ? (
        <ErrorPanel
          title={ledgerError}
          headingLevel="p"
          actions={
            <Button variant="outline" size="lg" onClick={onPaymentsRetry}>
              Try again
            </Button>
          }
        />
      ) : null}

      {ledger ? (
        <>
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-x-4 gap-y-5">
            <div>
              <dt className="text-sm text-ink-600">Held</dt>
              <dd className="mt-0.5 text-base font-medium text-ink-900">
                {formatCurrency(ledger.summary.heldKobo, order.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-ink-600">Released</dt>
              <dd className="mt-0.5 text-base font-medium text-ink-900">
                {formatCurrency(
                  ledger.summary.releasedKobo,
                  order.currency,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-ink-600">Refunded</dt>
              <dd className="mt-0.5 text-base font-medium text-ink-900">
                {formatCurrency(
                  ledger.summary.refundedKobo,
                  order.currency,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-ink-600">Funded</dt>
              <dd className="mt-0.5 text-base font-medium text-ink-900">
                {formatCurrency(ledger.summary.fundedKobo, order.currency)}
              </dd>
            </div>
          </dl>

          {ledger.entries.length === 0 ? (
            <p className="text-sm text-ink-700">
              No ledger entries yet. Funding will add the first entry.
            </p>
          ) : (
            <div>
              <table className="w-full text-left text-sm sm:text-base">
                <thead>
                  <tr className="border-b border-line text-sm text-ink-600">
                    <th scope="col" className="pb-2 pr-3 font-medium">Date</th>
                    <th scope="col" className="pb-2 pr-3 font-medium">Type</th>
                    <th scope="col" className="pb-2 pr-3 font-medium">Milestone</th>
                    <th scope="col" className="pb-2 text-right font-medium">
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
                      <td className="py-3.5 align-top pr-3 text-sm text-ink-600">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="py-3.5 align-top pr-3 font-medium text-ink-900">
                        {ledgerTypeLabels[entry.type]}
                      </td>
                      <td className="py-3.5 align-top pr-3 text-ink-700">
                        {entry.milestoneId
                          ? getMilestoneTitle(order, entry.milestoneId) ??
                            entry.milestoneId
                          : "Order balance"}
                      </td>
                      <td className="py-3.5 align-top text-right font-medium text-ink-900 tabular-nums">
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
    </Card>
  );
}
