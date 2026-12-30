import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "white"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "danger-outline";

export type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "border border-ink-900 bg-ink-900 text-white",
  white: "border border-line bg-surface text-ink-900",
  secondary:
    "border border-line bg-surface-card text-ink-900",
  outline:
    "border border-ink-500 bg-transparent text-ink-900",
  ghost: "text-ink-900",
  danger:
    "border border-danger-600 bg-danger-600 text-white",
  "danger-outline": "border border-danger-600 bg-transparent text-danger-700",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3 py-1.5 text-xs",
  md: "min-h-10 px-4 py-2 text-sm",
  lg: "min-h-11 px-5 py-2.5 text-base",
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
    "relative inline-flex select-none items-center justify-center gap-2.5 rounded-full font-medium transition-opacity duration-200 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-[''] hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-55",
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
            "flex items-center justify-center rounded-full",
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
