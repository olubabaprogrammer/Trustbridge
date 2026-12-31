import { Badge } from "@/components/ui/Badge";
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

  if (state === "disputed" || state === "cancelled") {
    const disputed = state === "disputed";

    return (
      <Card tone="open" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">Progress</h2>
          <Badge variant={disputed ? "dispute" : "neutral"}>
            {disputed ? "Paused by a dispute" : "Cancelled"}
          </Badge>
        </div>
        <p className="max-w-2xl text-base leading-6 text-ink-600">
          {disputed
            ? "The order carries on or closes once a reviewer decides. The audit log below has every step so far."
            : "This order was cancelled, so no more steps will follow. The audit log below has every step so far."}
        </p>
      </Card>
    );
  }

  return (
    <Card tone="open" className="space-y-5">
      <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">Progress</h2>
      <ol className="grid grid-cols-5 gap-x-1.5">
        {stepLabels.map((label, index) => {
          const stepState =
            index < currentIndex ? "done" : index === currentIndex ? "current" : "todo";

          return (
            <li
              key={label}
              aria-current={stepState === "current" ? "step" : undefined}
              className="min-w-0"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "block h-1.5 rounded-full",
                  stepState === "done" && "bg-brand-600",
                  stepState === "current" && "bg-ink-700",
                  stepState === "todo" && "bg-ink-900/15",
                )}
              />
              <p
                className={cn(
                  "mt-3 text-sm leading-5 sm:text-base",
                  // Five words do not fit across a phone: name the current step.
                  stepState === "current"
                    ? "font-medium text-ink-900 max-sm:whitespace-nowrap"
                    : "text-ink-600 max-sm:sr-only",
                  index === stepLabels.length - 1 && "max-sm:text-right",
                )}
              >
                {/* "Funded" would be untrue until the payment lands. */}
                {label === "Funded" && stepState !== "done"
                  ? "Funding"
                  : label}
                <span className="sr-only">
                  {stepState === "done"
                    ? ", done"
                    : stepState === "current"
                      ? ", current step"
                      : ", still to come"}
                </span>
              </p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
