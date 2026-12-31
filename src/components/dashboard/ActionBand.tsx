import Link from "next/link";
import { UpRightArrow } from "@/components/landing/Icons";
import { CutCard } from "@/components/ui/CutCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

export type Task = {
  key: string;
  href: string;
  action: string;
  about: string;
  /** One more fact, shown only on the leading card. */
  detail: string;
};

/** The first task leads on the page's only mint card; the rest are plain rows. */
export function ActionBand({
  tasks,
  loading,
  incomplete,
  className,
}: {
  tasks: Task[];
  loading: boolean;
  incomplete: boolean;
  className?: string;
}) {
  const [lead, ...others] = tasks;

  return (
    <section aria-labelledby="needs-action" className={className}>
      <h2
        id="needs-action"
        className="text-2xl font-normal tracking-[-0.03em] text-ink-900"
      >
        Needs your action
      </h2>

      {loading ? (
        <div role="status" className="mt-4">
          <span className="sr-only">Checking what needs your action…</span>
          <CutCard>
            <Skeleton className="mt-1 h-7 w-4/5 max-w-md" />
            <Skeleton className="mt-4 h-4 w-3/5 max-w-xs" />
          </CutCard>
        </div>
      ) : lead ? (
        <div className="mt-4 grid gap-x-16 gap-y-3 xl:grid-cols-12">
          <Link
            href={lead.href}
            className={cn(
              "group block self-start rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600",
              others.length > 0 ? "xl:col-span-8" : "xl:col-span-12",
            )}
          >
            <CutCard tone="mint" className="flex flex-col">
              <span className="block max-w-xl text-balance text-[26px] leading-[1.1] tracking-[-0.03em] text-ink-900 lg:text-[36px]">
                {lead.action}
              </span>
              <span className="mt-3 block max-w-xl text-base leading-6 text-ink-700 [overflow-wrap:anywhere] lg:text-lg">
                {lead.about}
              </span>
              <span className="ml-14 mt-auto line-clamp-2 max-w-md pt-6 text-sm font-medium leading-5 text-ink-900 [overflow-wrap:anywhere] lg:ml-[72px] lg:text-lg lg:leading-6">
                {lead.detail}
              </span>
              <span className="absolute bottom-5 right-5 flex h-12 w-12 items-center justify-center rounded-full bg-ink-700 text-white transition-transform duration-200 group-hover:scale-[1.08] motion-reduce:transition-none motion-reduce:group-hover:scale-100 lg:bottom-7 lg:right-7">
                <UpRightArrow className="h-3.5 w-3.5" />
              </span>
            </CutCard>
          </Link>

          {others.length > 0 ? (
            <ul className="divide-y divide-line xl:col-span-4 xl:border-t xl:border-line">
              {others.map((task) => (
                <li key={task.key}>
                  <Link
                    href={task.href}
                    className="group -mx-3 block rounded-[16px] px-3 py-5 transition-colors hover:bg-surface-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
                  >
                    <span className="flex items-center gap-2.5 text-lg font-medium leading-6 tracking-[-0.02em] text-ink-900">
                      {task.action}
                      <UpRightArrow className="h-3 w-3 shrink-0" />
                    </span>
                    <span className="mt-1 block text-sm leading-5 text-ink-600 [overflow-wrap:anywhere]">
                      {task.about}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : incomplete ? null : (
        <div className="mt-4">
          <CutCard className="min-h-[180px]! lg:min-h-[200px]!">
            <span className="block max-w-xl text-balance text-[26px] leading-[1.1] tracking-[-0.03em] text-ink-900 lg:text-[36px]">
              Nothing is waiting on you right now.
            </span>
          </CutCard>
        </div>
      )}

      {!loading && incomplete ? (
        <p className="mt-4 text-sm leading-6 text-ink-600">
          This list may be incomplete because some of your information did not
          load.
        </p>
      ) : null}
    </section>
  );
}
