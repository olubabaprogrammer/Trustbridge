import type { ReactNode } from "react";
import { BackLink, DisplayTitle } from "@/components/ui/DisplayTitle";

type PageHeaderProps = {
  title: ReactNode;
  /** One or two sentences on what the page is for. */
  children?: ReactNode;
  back?: { href: string; label: string };
  /** Current status, shown under the title. */
  status?: ReactNode;
  actions?: ReactNode;
};

/** The title block every work page opens with. */
export function PageHeader({
  title,
  children,
  back,
  status,
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
      <div className="min-w-0">
        {back ? <BackLink href={back.href}>{back.label}</BackLink> : null}
        <DisplayTitle>{title}</DisplayTitle>
        {status ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 lg:mt-6">
            {status}
          </div>
        ) : null}
        {children ? (
          <div className="mt-3 max-w-2xl space-y-1 text-pretty text-base leading-6 text-ink-600 lg:mt-5 lg:text-lg lg:leading-7">
            {children}
          </div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
