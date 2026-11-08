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
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold text-ink-900">Summary</h2>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink-500">Buyer</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink-900">
            {buyerName}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Seller</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink-900">
            {sellerName}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Total</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink-900">
            {formatCurrency(order.totalAmountKobo, order.currency)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Quantity</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink-900">
            {order.quantity}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Deadline</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink-900">
            {deadline ? formatDate(deadline) : "No milestones yet"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-500">Items</dt>
          <dd className="mt-0.5 text-sm text-ink-700">
            {order.quantity} × {order.title}. {order.description}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-500">Acceptance criteria</dt>
          <dd className="mt-0.5 text-sm text-ink-700">
            {order.agreement?.acceptanceCriteria ??
              "No agreement has been created yet."}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-500">Cancellation terms</dt>
          <dd className="mt-0.5 text-sm text-ink-700">
            {order.agreement?.cancellationTerms ??
              "No cancellation terms yet."}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-500">Refund terms</dt>
          <dd className="mt-0.5 text-sm text-ink-700">
            {order.agreement?.refundTerms ?? "No refund terms yet."}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Created</dt>
          <dd className="mt-0.5 text-sm text-ink-700">
            {formatDate(order.createdAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Last updated</dt>
          <dd className="mt-0.5 text-sm text-ink-700">
            {formatDate(order.updatedAt)}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
