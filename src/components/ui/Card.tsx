import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type CardPadding = "none" | "xs" | "sm" | "md" | "lg";
type CardTone = "dark" | "pale" | "secondary" | "inner";

const paddingClasses: Record<CardPadding, string> = {
  none: "",
  xs: "p-2.5 sm:p-3",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

const toneClasses: Record<CardTone, string> = {
  dark: "border-line bg-surface-card text-ink-900",
  pale: "border-line-pale bg-surface-50 text-ink-900",
  secondary: "border-line-pale bg-brand-50 text-ink-900",
  inner: "border-line-pale bg-surface-50 text-ink-900",
};

type CardProps = HTMLAttributes<HTMLDivElement> & {
  padding?: CardPadding;
  tone?: CardTone;
};

export function Card({
  padding = "md",
  tone = "dark",
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[24px] border transition-colors",
        toneClasses[tone],
        paddingClasses[padding],
        className,
      )}
      {...props}
    />
  );
}
