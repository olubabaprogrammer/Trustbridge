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
  const facts = [
    { label: "Buyer", value: buyerName },
    { label: "Seller", value: sellerName },
    { label: "Total", value: formatCurrency(order.totalAmountKobo, order.currency) },
    { label: "Quantity", value: order.quantity },
    {
      label: "Deadline",
      value: deadline ? formatDate(deadline) : "No milestones yet",
    },
  ];

  return (
    <Card className="space-y-5">
      <h2 className="text-lg font-medium text-ink-900">Summary</h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
        {facts.map((fact) => (
          <div key={fact.label} className="min-w-0">
            <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
              {fact.label}
            </dt>
            <dd className="mt-1 break-words text-sm font-medium text-ink-900">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
