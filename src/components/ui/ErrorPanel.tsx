import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** What broke, what to do about it, and the way to try again. */
export function ErrorPanel({
  title,
  children,
  actions,
  headingLevel: Heading = "h2",
  className,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  headingLevel?: "h1" | "h2" | "p";
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "space-y-3 rounded-[28px] border border-danger-600 bg-danger-50 p-6 text-danger-700",
        className,
      )}
    >
      <Heading className="text-lg font-medium tracking-[-0.02em]">{title}</Heading>
      {children ? <p className="text-base leading-6">{children}</p> : null}
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
