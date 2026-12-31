import Link from "next/link";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Order } from "@/types";

/** Where the work stands, in words. Display only: it reads what is loaded. */
function progressNote(order: Order): string {
  if (order.status === "completed" || order.status === "cancelled") {
    return `Updated ${formatDate(order.updatedAt)}`;
  }

  const milestones = order.agreement?.milestones ?? [];
  const disputed = milestones.find((item) => item.status === "disputed");

  if (disputed) {
    return `${disputed.title} is disputed · ${formatCurrency(
      disputed.amountKobo,
      order.currency,
    )}`;
  }

  const current = milestones.find(
    (item) => item.status !== "approved" && item.status !== "closed_by_dispute",
  );

  if (current) {
    return `${current.title} · due ${formatDate(current.dueDate)}`;
  }

  return order.agreement
    ? `Delivery due ${formatDate(order.agreement.deliveryDeadline)}`
    : `Created ${formatDate(order.createdAt)}`;
}

function MilestoneProgress({ order }: { order: Order }) {
  const milestones = order.agreement?.milestones ?? [];

  if (milestones.length === 0) {
    return <span />;
  }

  const approved = milestones.filter(
    (item) => item.status === "approved",
  ).length;

  return (
    <span className="block w-40 min-w-0 md:col-start-2 md:row-span-2 md:row-start-1 md:w-auto">
      <span aria-hidden="true" className="flex gap-1">
        {milestones.map((item) => (
          <span
            key={item.id}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              item.status === "approved"
                ? "bg-brand-600"
                : item.status === "disputed"
                  ? "bg-dispute-600"
                  : "bg-ink-900/15",
            )}
          />
        ))}
      </span>
      <span className="mt-2 block text-sm leading-5 text-ink-600 tabular-nums">
        {approved} of {milestones.length} approved
        <span className="sr-only"> milestones</span>
      </span>
    </span>
  );
}

export function OrderRows({ orders }: { orders: Order[] }) {
  return (
    <ul className="divide-y divide-line border-t border-line">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={`/orders/${order.id}`}
            className="-mx-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 rounded-[16px] px-3 py-5 transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 md:grid-cols-[minmax(0,1fr)_8.5rem_13.25rem_6.5rem] md:items-center"
          >
            <span className="text-lg font-medium leading-6 tracking-[-0.02em] text-ink-900 [overflow-wrap:anywhere]">
              {order.title}
            </span>
            <span className="col-span-2 mt-1 text-sm leading-5 text-ink-600 [overflow-wrap:anywhere] md:col-span-1 md:col-start-1">
              {progressNote(order)}
            </span>
            {/* One line on phones; two separate columns from tablet up. */}
            <span className="col-span-2 mt-3.5 flex items-end justify-between gap-4 md:contents">
              <MilestoneProgress order={order} />
              <span className="shrink-0 md:col-start-3 md:row-span-2 md:row-start-1">
                <OrderStatusBadge status={order.status} />
              </span>
            </span>
            <span className="col-start-2 row-start-1 text-right text-lg font-medium leading-6 text-ink-900 tabular-nums md:col-start-4 md:row-span-2 md:row-start-1">
              {formatCurrency(order.totalAmountKobo, order.currency)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
