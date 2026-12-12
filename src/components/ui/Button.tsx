import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "white"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "border border-ink-900 bg-ink-900 text-white hover:bg-ink-700",
  white: "border border-line bg-surface text-ink-900 hover:bg-surface-50",
  secondary:
    "border border-line bg-surface-card text-ink-900 hover:bg-surface-50",
  outline:
    "border border-line bg-transparent text-ink-900 hover:border-ink-500 hover:bg-surface-50",
  ghost: "text-ink-900 hover:bg-black/5",
  danger:
    "border border-danger-600 bg-danger-600 text-white hover:bg-danger-700",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "px-5 py-3 text-base",
};

const arrowSizeClasses: Record<ButtonSize, string> = {
  sm: "h-5 w-5",
  md: "h-6 w-6",
  lg: "h-7 w-7",
};

type ButtonStylesOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: ButtonStylesOptions = {}): string {
  return cn(
    "group inline-flex select-none items-center justify-center gap-2.5 rounded-full font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-50",
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  showArrow?: boolean;
  arrowBg?: "orange" | "white" | "black";
  children?: ReactNode;
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  showArrow = false,
  arrowBg,
  children,
  ...props
}: ButtonProps) {
  const resolvedArrowBg =
    arrowBg ?? (variant === "primary" ? "white" : "black");

  const arrowBgClasses = {
    orange: "bg-brand-600 text-white",
    black: "bg-ink-900 text-white",
    white: "bg-surface text-ink-900",
  }[resolvedArrowBg];

  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    >
      <span>{children}</span>
      {showArrow && (
        <span
          className={cn(
            "flex items-center justify-center rounded-full transition-transform duration-150 group-hover:translate-x-0.5",
            arrowSizeClasses[size],
            arrowBgClasses,
          )}
        >
          <ChevronRight className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
        </span>
      )}
    </button>
  );
}
