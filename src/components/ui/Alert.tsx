import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type AlertVariant = "error" | "success" | "warning" | "info";

const variantClasses: Record<AlertVariant, string> = {
  error: "border-danger-600/20 bg-danger-50 text-danger-700",
  success: "border-success-600/20 bg-success-50 text-success-700",
  warning: "border-warning-600/20 bg-warning-50 text-warning-700",
  info: "border-brand-100 bg-brand-50 text-brand-700",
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
        "rounded-lg border px-3 py-2 text-sm font-medium",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
