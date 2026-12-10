import type { HTMLAttributes } from "react";

type PageContainerWidth = "default" | "narrow";

type PageContainerProps = HTMLAttributes<HTMLDivElement> & {
  width?: PageContainerWidth;
};

export function PageContainer({
  width = "default",
  className,
  ...props
}: PageContainerProps) {
  void width;

  return <div className={className} {...props} />;
}
