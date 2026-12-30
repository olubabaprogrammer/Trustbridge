import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";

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
      return { state: "completed", currentIndex: 5 };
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
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium text-ink-900">Status timeline</h2>
          <Alert variant="error">Disputed</Alert>
        </div>
        <p className="text-sm leading-relaxed text-ink-600">
          The order is disputed. The timeline below shows the current stage before
          the dispute; the audit log has the full history.
        </p>
      </Card>
    );
  }

  if (state === "cancelled") {
    return (
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium text-ink-900">Status timeline</h2>
          <Alert variant="info">Cancelled</Alert>
        </div>
        <p className="text-sm leading-relaxed text-ink-600">
          This order was cancelled and is no longer in the delivery pipeline.
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-5">
      <h2 className="text-lg font-medium text-ink-900">Status timeline</h2>
      <ol className="grid gap-4 sm:grid-cols-5">
        {stepLabels.map((label, index) => {
          const stepState =
            index < currentIndex ? "done" : index === currentIndex ? "current" : "todo";

          return (
            <li
              key={label}
              aria-current={stepState === "current" ? "step" : undefined}
              className="flex items-center gap-3 sm:flex-col sm:items-start"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                  stepState === "done" &&
                    "border-success-600/30 bg-success-50 text-success-700",
                  stepState === "current" &&
                    "border-brand-700 bg-brand-700 text-white",
                  stepState === "todo" && "border-line text-ink-500",
                )}
              >
                {stepState === "done" ? "✓" : index + 1}
              </span>
              <div>
                <p className="text-sm font-medium text-ink-900">
                  {/* "Funded" would be untrue until the payment lands. */}
                  {label === "Funded" && stepState !== "done"
                    ? "Funding"
                    : label}
                </p>
                <p className="mt-0.5 text-[11px] uppercase tracking-[0.08em] text-ink-500">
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
