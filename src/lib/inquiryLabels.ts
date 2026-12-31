import type { BadgeVariant } from "@/components/ui/Badge";
import type { Inquiry } from "@/types";

export function inquiryStatusBadge(status: Inquiry["status"]): {
  label: string;
  variant: BadgeVariant;
} {
  if (status === "converted") {
    return { label: "Order created", variant: "success" };
  }

  return {
    label: status.charAt(0).toUpperCase() + status.slice(1),
    variant: status === "open" ? "brand" : "neutral",
  };
}
