import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Quiet underlined link with a full-size tap area. */
export const textLink =
  "relative text-sm font-medium text-ink-900 underline decoration-field underline-offset-4 transition-colors after:absolute after:inset-x-0 after:-inset-y-3 after:content-[''] hover:decoration-ink-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600";

export function DisplayTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-balance text-4xl font-normal leading-none tracking-[-0.04em] text-ink-700 [overflow-wrap:anywhere] md:text-5xl lg:text-[64px]">
      {children}
    </h1>
  );
}

/** The one serif accent in a title. */
export function TitleAccent({ children }: { children: ReactNode }) {
  return (
    <span className="font-serif text-[1.16em] italic leading-[0.9] tracking-[-0.02em] text-brand-700">
      {children}
    </span>
  );
}

export function BackLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn(textLink, "mb-5 inline-block")}>
      {children}
    </Link>
  );
}
