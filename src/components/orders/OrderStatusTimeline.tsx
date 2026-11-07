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
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink-900">Status timeline</h2>
          <Alert variant="error">Disputed</Alert>
        </div>
        <p className="text-sm leading-6 text-ink-700">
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
          <h2 className="text-lg font-semibold text-ink-900">Status timeline</h2>
          <Alert variant="info">Cancelled</Alert>
        </div>
        <p className="text-sm leading-6 text-ink-700">
          This order was cancelled and is no longer in the delivery pipeline.
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold text-ink-900">Status timeline</h2>
      <ol className="space-y-3">
        {stepLabels.map((label, index) => {
          const stepState =
            index < currentIndex ? "done" : index === currentIndex ? "current" : "todo";

          return (
            <li
              key={label}
              className="flex items-start gap-3 rounded-lg border border-line p-3"
            >
              <span
                className={
                  stepState === "done"
                    ? "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-50 text-xs font-semibold text-success-700"
                    : stepState === "current"
                      ? "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-brand-600 bg-surface text-xs font-semibold text-brand-700"
                      : "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-xs font-semibold text-ink-500"
                }
              >
                {stepState === "done" ? "✓" : index + 1}
              </span>
              <div>
                <p className="text-sm font-medium text-ink-900">{label}</p>
                <p className="text-xs text-ink-500">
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
