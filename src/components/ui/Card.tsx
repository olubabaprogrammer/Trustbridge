import type { HTMLAttributes } from "react";

type CardPadding = "none" | "xs" | "sm" | "md" | "lg";
type CardTone = "dark" | "pale" | "secondary" | "inner";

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
  void padding;
  void tone;

  return <div className={className} {...props} />;
}
