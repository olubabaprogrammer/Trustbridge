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
  primary: "border border-ink bg-ink text-lichen hover:bg-ink/90",
  white: "border border-line bg-lichen text-ink hover:bg-white",
  secondary: "border border-line bg-transparent text-ink hover:bg-white/60",
  outline: "border border-line bg-transparent text-ink hover:border-ink/40",
  ghost: "text-ink hover:bg-ink/5",
  danger:
    "border border-danger-600 bg-danger-600 text-lichen hover:bg-danger-700",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs rounded-full",
  md: "px-4 py-2 text-sm rounded-full",
  lg: "px-5 py-3 text-base rounded-full",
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
    "group inline-flex select-none items-center justify-center gap-2.5 font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 focus-visible:ring-offset-2 focus-visible:ring-offset-lichen disabled:pointer-events-none disabled:opacity-50",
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
    orange: "bg-signal text-ink",
    black: "bg-ink text-lichen",
    white: "bg-lichen text-ink",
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
