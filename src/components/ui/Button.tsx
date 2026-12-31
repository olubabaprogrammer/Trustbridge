import type { ButtonHTMLAttributes, ReactNode } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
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
  primary: "border border-ink-700 bg-ink-700 text-white",
  white: "border border-line bg-surface text-ink-900",
  secondary:
    "border border-line bg-surface-card text-ink-900",
  outline:
    "border border-field bg-surface text-ink-900 hover:border-ink-900",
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

/**
 * The landing page's main action: a charcoal label with a mint arrow beside it.
 * Use it for the one main action on a page.
 */
export function actionStyles(className?: string): string {
  return cn(
    "group relative inline-flex min-h-11 select-none items-stretch rounded-full text-[15px] font-medium tracking-[-0.02em] transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:scale-100 motion-reduce:transition-none motion-reduce:hover:scale-100",
    className,
  );
}

export function ActionLabel({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="flex flex-1 items-center justify-center rounded-full bg-ink-700 px-5 text-white">
        {children}
      </span>
      <span className="flex w-11 shrink-0 items-center justify-center rounded-full bg-mint text-ink-900">
        <UpRightArrow className="h-3 w-3" />
      </span>
    </>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  showArrow?: boolean;
  arrowBg?: "mint" | "white" | "black";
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
    arrowBg ?? (variant === "primary" ? "mint" : "black");

  const arrowBgClasses = {
    mint: "bg-mint text-ink-900",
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
          <UpRightArrow className={size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5"} />
        </span>
      )}
    </button>
  );
}
