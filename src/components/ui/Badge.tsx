import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant =
  | "neutral"
  | "brand"
  | "success"
  | "warning"
  | "danger"
  | "dispute";

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "border-line bg-surface-50 text-ink-700",
  brand: "border-brand-600/30 bg-brand-50 text-ink-900",
  success: "border-success-600/30 bg-success-50 text-success-700",
  warning: "border-warning-600/30 bg-warning-50 text-warning-700",
  danger: "border-danger-600/30 bg-danger-50 text-danger-700",
  dispute: "border-dispute-600/30 bg-dispute-50 text-dispute-600",
};

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
};

export function Badge({
  variant = "neutral",
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
