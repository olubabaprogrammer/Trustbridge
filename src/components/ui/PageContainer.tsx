import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type PageContainerProps = HTMLAttributes<HTMLDivElement> & {
  /** Narrow keeps the same left edge and shortens the content. */
  width?: "default" | "narrow";
};

/** The page frame. Its gutter lines content up with the wordmark. */
export function PageContainer({
  width = "default",
  className,
  ...props
}: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[1920px] px-[var(--edge)] pb-16 pt-8 lg:pb-24 lg:pt-12",
        width === "narrow" && "*:max-w-3xl",
        className,
      )}
      {...props}
    />
  );
}
