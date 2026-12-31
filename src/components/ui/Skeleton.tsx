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

/** Placeholder rows for lists, with a spoken label for screen readers. */
export function SkeletonRows({
  label,
  rows = 3,
}: {
  label: string;
  rows?: number;
}) {
  return (
    <div
      role="status"
      className="divide-y divide-line rounded-[28px] border border-line bg-surface px-5 sm:px-6"
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-6 py-5"
        >
          <div className="min-w-0 flex-1 space-y-2.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-3.5 w-20" />
        </div>
      ))}
    </div>
  );
}
