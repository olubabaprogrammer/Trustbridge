import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";

type TimelineState =
  | "agreement"
  | "funded"
  | "in_progress"
  | "delivered"
  | "completed"
  | "disputed"
  | "cancelled";

function getTimelineState(
  status: string,
): { state: TimelineState; currentIndex: number } {
  switch (status) {
    case "cancelled":
      return { state: "cancelled", currentIndex: -1 };
    case "disputed":
      return { state: "disputed", currentIndex: 2 };
    case "completed":
      return { state: "completed", currentIndex: 4 };
    case "awaiting_delivery":
      return { state: "delivered", currentIndex: 3 };
    case "in_progress":
      return { state: "in_progress", currentIndex: 2 };
    case "awaiting_funding":
      return { state: "funded", currentIndex: 1 };
    default:
      return { state: "agreement", currentIndex: 0 };
  }
}

const stepLabels: readonly string[] = [
  "Agreement",
  "Funded",
  "In progress",
  "Delivered",
  "Completed",
];

export function OrderStatusTimeline({ status }: { status: string }) {
  const { state, currentIndex } = getTimelineState(status);

  if (state === "disputed") {
    return (
      <Card tone="dark" className="p-5 space-y-3 bg-surface-card border border-white/10 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-mono font-bold text-white uppercase tracking-wider">Status timeline</h2>
          <Alert variant="error">Disputed</Alert>
        </div>
        <p className="text-xs font-mono leading-relaxed text-ink-600">
          The order is disputed. The timeline below shows the current stage before
          the dispute; the audit log has the full history.
        </p>
      </Card>
    );
  }

  if (state === "cancelled") {
    return (
      <Card tone="dark" className="p-5 space-y-3 bg-surface-card border border-white/10 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-mono font-bold text-white uppercase tracking-wider">Status timeline</h2>
          <Alert variant="info">Cancelled</Alert>
        </div>
        <p className="text-xs font-mono leading-relaxed text-ink-600">
          This order was cancelled and is no longer in the delivery pipeline.
        </p>
      </Card>
    );
  }

  return (
    <Card tone="dark" className="p-5 sm:p-6 space-y-4 bg-surface-card border border-white/10 rounded-2xl">
      <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-white">Status timeline</h2>
      <ol className="space-y-2">
        {stepLabels.map((label, index) => {
          const stepState =
            index < currentIndex ? "done" : index === currentIndex ? "current" : "todo";

          return (
            <li
              key={label}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
            >
              <span
                className={
                  stepState === "done"
                    ? "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-success-50 border border-success-600/30 text-xs font-mono font-bold text-success-600"
                    : stepState === "current"
                    ? "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent-orange text-xs font-mono font-bold text-white shadow-sm"
                    : "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-xs font-mono text-ink-500"
                }
              >
                {stepState === "done" ? "✓" : index + 1}
              </span>
              <div className="flex-1 flex items-center justify-between">
                <p className="text-xs font-mono font-bold text-white">{label}</p>
                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-500">
                  {stepState === "done"
                    ? "Done"
                    : stepState === "current"
                    ? "Current"
                    : "Waiting"}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
