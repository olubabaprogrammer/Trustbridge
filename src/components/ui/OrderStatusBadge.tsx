import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { orderStatusLabels } from "@/lib/orderLabels";
import type { OrderStatus } from "@/types";

const statusVariants: Record<OrderStatus, BadgeVariant> = {
  draft: "neutral",
  awaiting_acceptance: "warning",
  awaiting_funding: "warning",
  in_progress: "brand",
  awaiting_delivery: "brand",
  completed: "success",
  disputed: "dispute",
  cancelled: "neutral",
};

type OrderStatusBadgeProps = {
  status: OrderStatus;
  className?: string;
};

export function OrderStatusBadge({
  status,
  className,
}: OrderStatusBadgeProps) {
  return (
    <Badge variant={statusVariants[status]} className={className}>
      {orderStatusLabels[status]}
    </Badge>
  );
}
