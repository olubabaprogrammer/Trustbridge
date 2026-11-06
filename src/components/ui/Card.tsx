import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type CardPadding = "none" | "sm" | "md" | "lg";

const paddingClasses: Record<CardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

type CardProps = HTMLAttributes<HTMLDivElement> & {
  padding?: CardPadding;
};

export function Card({ padding = "md", className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-line bg-surface shadow-sm",
        paddingClasses[padding],
        className,
      )}
      {...props}
    />
  );
}
