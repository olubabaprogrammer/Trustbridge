import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type PageContainerWidth = "default" | "narrow";

const widthClasses: Record<PageContainerWidth, string> = {
  default: "max-w-7xl",
  narrow: "max-w-3xl",
};

type PageContainerProps = HTMLAttributes<HTMLDivElement> & {
  width?: PageContainerWidth;
};

export function PageContainer({
  width = "default",
  className,
  ...props
}: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-10",
        widthClasses[width],
        className,
      )}
      {...props}
    />
  );
}
