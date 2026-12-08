import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { milestoneStatusLabels } from "@/lib/orderLabels";
import type { MilestoneStatus } from "@/types";

const statusVariants: Record<MilestoneStatus, BadgeVariant> = {
  pending: "neutral",
  in_progress: "brand",
  submitted: "warning",
  approved: "success",
  disputed: "dispute",
  closed_by_dispute: "neutral",
};

type MilestoneStatusBadgeProps = {
  status: MilestoneStatus;
  className?: string;
};

export function MilestoneStatusBadge({
  status,
  className,
}: MilestoneStatusBadgeProps) {
  return (
    <Badge variant={statusVariants[status]} className={className}>
      {milestoneStatusLabels[status]}
    </Badge>
  );
}
