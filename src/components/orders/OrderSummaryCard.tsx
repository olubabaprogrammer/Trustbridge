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
    <Card tone="inner" className="p-5 sm:p-6 space-y-4 bg-inner-card border border-black/5 rounded-2xl">
      <div className="space-y-0.5">
        <span className="font-bubbledot text-xs text-black/50 block">SPECIFICATIONS</span>
        <h2 className="text-base font-mono font-bold text-black uppercase">Summary</h2>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 text-xs font-mono">
        <div>
          <dt className="text-[10px] uppercase font-bold text-black/50">Buyer</dt>
          <dd className="mt-0.5 text-sm font-bold text-black">
            {buyerName}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-black/50">Seller</dt>
          <dd className="mt-0.5 text-sm font-bold text-black">
            {sellerName}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-black/50">Total</dt>
          <dd className="mt-0.5 text-sm font-bold text-black">
            {formatCurrency(order.totalAmountKobo, order.currency)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-black/50">Quantity</dt>
          <dd className="mt-0.5 text-sm font-bold text-black">
            {order.quantity}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase font-bold text-black/50">Deadline</dt>
          <dd className="mt-0.5 text-xs font-bold text-black">
            {deadline ? formatDate(deadline) : "No milestones yet"}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
