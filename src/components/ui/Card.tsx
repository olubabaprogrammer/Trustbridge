import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type CardTone = "outline" | "open" | "inner";

const toneClasses: Record<CardTone, string> = {
  /** A side panel. */
  outline: "rounded-[28px] border border-line bg-surface p-5 sm:p-7",
  /** The default for a page section: a hairline, no box. */
  open: "border-t border-line pt-6 lg:pt-8",
  inner: "rounded-[28px] bg-surface-card p-6 sm:p-8",
};

type CardProps = HTMLAttributes<HTMLDivElement> & {
  tone?: CardTone;
};

export function Card({ tone = "outline", className, ...props }: CardProps) {
  return (
    <div
      className={cn("min-w-0 text-ink-900", toneClasses[tone], className)}
      {...props}
    />
  );
}
