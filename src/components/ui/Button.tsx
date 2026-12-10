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
  void variant;
  void size;
  return cn(className);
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
  void arrowBg;

  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    >
      <span>{children}</span>
      {showArrow && (
        <span>
          <ChevronRight />
        </span>
      )}
    </button>
  );
}
