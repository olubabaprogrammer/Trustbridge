import { Card } from "@/components/ui/Card";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Order } from "@/types";
import { getDeadline } from "@/components/orders/orderDetailHelpers";

export function OrderSummaryCard({
  order,
  buyerName,
  sellerName,
}: {
  order: Order;
  buyerName: string;
  sellerName: string;
}) {
  const deadline = getDeadline(order);

  return (
    <Card tone="inner" className="p-5 sm:p-6 space-y-4 bg-inner-card border border-line-pale rounded-2xl">
      <div className="space-y-0.5">
        <span className="text-xs text-ink-600 block">SPECIFICATIONS</span>
        <h2 className="text-base font-mono font-bold text-ink-900 uppercase">Summary</h2>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 text-xs font-mono">
        <div>
          <dt className="text-[10px] uppercase font-bold text-ink-600">Buyer</dt>
          <dd className="mt-0.5 text-sm font-bold text-ink-900">
            {buyerName}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-ink-600">Seller</dt>
          <dd className="mt-0.5 text-sm font-bold text-ink-900">
            {sellerName}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-ink-600">Total</dt>
          <dd className="mt-0.5 text-sm font-bold text-ink-900">
            {formatCurrency(order.totalAmountKobo, order.currency)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-ink-600">Quantity</dt>
          <dd className="mt-0.5 text-sm font-bold text-ink-900">
            {order.quantity}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-ink-600">Deadline</dt>
          <dd className="mt-0.5 text-xs font-bold text-ink-900">
            {deadline ? formatDate(deadline) : "No milestones yet"}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
