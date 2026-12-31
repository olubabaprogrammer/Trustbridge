import type { ReactNode } from "react";
import { DisplayTitle } from "@/components/ui/DisplayTitle";
import { PageContainer } from "@/components/ui/PageContainer";

/** A page that only explains why there is nothing to do here, and the way on. */
export function NoticePage({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <PageContainer width="narrow">
      <DisplayTitle>{title}</DisplayTitle>
      <p className="mt-4 text-pretty text-base leading-6 text-ink-600 lg:mt-6 lg:text-lg lg:leading-7">
        {children}
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div>
    </PageContainer>
  );
}
