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
  neutral: "border-white/10 bg-white/5 text-ink-600",
  brand: "border-accent-orange/30 bg-accent-orange/10 text-accent-orange",
  success: "border-success-600/30 bg-success-50 text-success-600",
  warning: "border-warning-600/30 bg-warning-50 text-warning-600",
  danger: "border-danger-600/30 bg-danger-50 text-danger-600",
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
        "inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-mono font-medium tracking-tight",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
