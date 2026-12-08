import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type AlertVariant = "error" | "success" | "warning" | "info";

const variantClasses: Record<AlertVariant, string> = {
  error: "border-danger-600/30 bg-danger-50 text-danger-600",
  success: "border-success-600/30 bg-success-50 text-success-600",
  warning: "border-warning-600/30 bg-warning-50 text-warning-600",
  info: "border-white/20 bg-white/5 text-ink-900",
};

type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: AlertVariant;
};

export function Alert({
  variant = "info",
  className,
  ...props
}: AlertProps) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-3.5 py-2.5 text-xs font-mono font-medium tracking-tight",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
