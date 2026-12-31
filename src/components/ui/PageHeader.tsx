import Link from "next/link";
import type { ReactNode } from "react";

type PageHeaderProps = {
  title: ReactNode;
  /** One sentence on what the page is for. */
  children?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
};

/** The one title block every app page opens with. */
export function PageHeader({ title, children, back, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 space-y-3">
        {back ? (
          <Link
            href={back.href}
            className="relative inline-block rounded-full text-sm text-ink-700 underline decoration-field underline-offset-4 transition-colors after:absolute after:inset-x-0 after:-inset-y-3 after:content-[''] hover:text-ink-900 hover:decoration-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            {back.label}
          </Link>
        ) : null}
        <h1 className="text-4xl font-normal leading-[1.05] tracking-[-0.04em] text-ink-700 [overflow-wrap:anywhere] sm:text-5xl">
          {title}
        </h1>
        {children ? (
          <div className="max-w-2xl space-y-1 text-base leading-7 tracking-[-0.01em] text-ink-600">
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
