/**
 * Share of completed orders that were on time. Decorative: the sentence beside
 * it carries the meaning. Never shown for a sample too small to give a rate.
 */
export function OnTimeBar({ onTime, late }: { onTime: number; late: number }) {
  return (
    <span aria-hidden="true" className="flex h-1.5 max-w-xs gap-1">
      {onTime > 0 ? (
        <span
          className="rounded-full bg-brand-600"
          style={{ flexGrow: onTime }}
        />
      ) : null}
      {late > 0 ? (
        <span
          className="rounded-full bg-ink-900/15"
          style={{ flexGrow: late }}
        />
      ) : null}
    </span>
  );
}
