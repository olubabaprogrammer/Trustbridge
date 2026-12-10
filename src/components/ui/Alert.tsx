import type { HTMLAttributes } from "react";

export type AlertVariant = "error" | "success" | "warning" | "info";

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
      className={className}
      {...props}
    />
  );
}
