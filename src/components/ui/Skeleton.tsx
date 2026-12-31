import { PageContainer } from "@/components/ui/PageContainer";
import { cn } from "@/lib/cn";

/** One grey bar. Compose several in the shape of the content to come. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block animate-pulse rounded-full bg-surface-50 motion-reduce:animate-none",
        className,
      )}
    />
  );
}

/** Open hairline rows, for pages that list without a box. */
export function OpenRowsSkeleton({
  label,
  rows,
  large = false,
}: {
  label: string;
  rows: number;
  large?: boolean;
}) {
  return (
    <div role="status" className="divide-y divide-line border-t border-line">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className={cn(
            "flex items-center justify-between gap-6",
            large ? "min-h-[168px]" : "min-h-[89px]",
          )}
        >
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className={large ? "h-8 w-2/5" : "h-4 w-2/5"} />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className={large ? "h-12 w-12" : "h-4 w-20"} />
        </div>
      ))}
    </div>
  );
}

/** A whole page still loading: its title, then its rows. */
export function PageSkeleton({
  label,
  rows = 4,
}: {
  label: string;
  rows?: number;
}) {
  return (
    <PageContainer>
      <Skeleton className="mb-14 h-10 w-3/5 max-w-lg lg:h-16" />
      <OpenRowsSkeleton label={label} rows={rows} />
    </PageContainer>
  );
}
