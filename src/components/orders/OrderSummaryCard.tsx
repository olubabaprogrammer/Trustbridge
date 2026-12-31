import { Card } from "@/components/ui/Card";
import { MoneyFigure } from "@/components/ui/MoneyFigure";
import { formatDate } from "@/lib/format";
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
    { label: "Quantity", value: order.quantity },
    {
      label: "Deadline",
      value: deadline ? formatDate(deadline) : "No milestones yet",
    },
  ];

  return (
    <Card tone="open">
      <h2 className="sr-only">Summary</h2>
      <dl className="flex flex-wrap items-end gap-x-16 gap-y-8">
        <div className="flex flex-col-reverse gap-2">
          <dt className="text-base text-ink-600">Order total</dt>
          <dd className="text-5xl leading-none text-ink-900 lg:text-[64px]">
            <MoneyFigure
              amountKobo={order.totalAmountKobo}
              currency={order.currency}
            />
          </dd>
        </div>
        <div className="grid min-w-0 flex-1 basis-80 grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <dt className="text-sm text-ink-600">{fact.label}</dt>
              <dd className="mt-0.5 text-base font-medium text-ink-900 [overflow-wrap:anywhere]">
                {fact.value}
              </dd>
            </div>
          ))}
        </div>
      </dl>
    </Card>
  );
}
