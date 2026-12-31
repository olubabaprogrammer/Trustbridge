import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type AlertVariant =
  | "error"
  | "success"
  | "warning"
  | "info"
  | "dispute";

const variantClasses: Record<AlertVariant, string> = {
  error: "border-danger-600/30 bg-danger-50 text-danger-700",
  success: "border-success-600/30 bg-success-50 text-success-700",
  warning: "border-warning-600/30 bg-warning-50 text-warning-700",
  info: "border-line bg-surface-50 text-ink-700",
  dispute: "border-dispute-600/30 bg-dispute-50 text-dispute-600",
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
        "rounded-[20px] border px-4 py-3 text-sm font-medium leading-6 [overflow-wrap:anywhere]",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
