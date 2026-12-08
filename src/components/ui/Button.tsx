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
  primary:
    "bg-black text-white border border-line hover:border-white/30 focus-visible:ring-2 focus-visible:ring-accent-orange/70",
  white:
    "bg-white text-black shadow-md hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-black",
  secondary:
    "bg-white/10 text-white hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-accent-orange/70",
  outline:
    "border border-line bg-surface-card text-ink-700 hover:text-white hover:border-white/30 focus-visible:ring-2 focus-visible:ring-accent-orange/70",
  ghost:
    "text-ink-700 hover:text-white hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-accent-orange/70",
  danger:
    "bg-danger-600 text-white hover:bg-danger-700 focus-visible:ring-2 focus-visible:ring-danger-600",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs rounded-xl",
  md: "px-4 py-2 text-sm rounded-xl",
  lg: "px-5 py-3 text-base rounded-2xl",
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
    "group inline-flex items-center justify-center gap-2.5 font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 select-none",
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
    arrowBg ??
    (variant === "white"
      ? "black"
      : variant === "primary"
      ? "orange"
      : "white");

  const arrowBgClasses = {
    orange: "bg-accent-orange text-white",
    black: "bg-black text-white",
    white: "bg-white/10 text-white",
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
            "flex items-center justify-center rounded-lg transition-transform duration-150 group-hover:translate-x-0.5",
            size === "sm" ? "w-5 h-5" : size === "lg" ? "w-7 h-7" : "w-6 h-6",
            arrowBgClasses,
          )}
        >
          <ChevronRight className={size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5"} />
        </span>
      )}
    </button>
  );
}
