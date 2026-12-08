import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { orderEventLabels } from "@/lib/orderLabels";
import type { Order, OrderEvent, User } from "@/types";
import {
  actionVariant,
  enabledActionTypes,
  eventAvailabilityLabel,
  getMilestoneTitle,
  roleLabels,
} from "@/components/orders/orderDetailHelpers";

export function OrderAvailableActionsCard({
  order,
  user,
  availableEvents,
  pendingActionKey,
  handleAction,
  handleRequestChanges,
  handleSubmitMilestone,
}: {
  order: Order;
  user: User;
  availableEvents: OrderEvent[];
  pendingActionKey: string | null;
  handleAction: (event: OrderEvent) => Promise<void>;
  handleRequestChanges: (milestoneId: string) => Promise<void>;
  handleSubmitMilestone: (milestoneId: string) => Promise<void>;
}) {
  return (
    <Card tone="dark" className="space-y-3 p-6">
      <div>
        <h2 className="text-lg font-semibold text-white">
          Available actions
        </h2>
        <p className="mt-1 text-xs text-white/50">
          For the {roleLabels[user.role].toLowerCase()} demo role ·
          checked on the server
        </p>
      </div>

      {availableEvents.length === 0 ? (
        <p className="text-sm text-white/60">
          No actions available for you right now.
        </p>
      ) : (
        <ul className="space-y-2">
          {availableEvents.map((event) => {
            const eventKey = `${event.type}:${event.milestoneId ?? "order"}`;
            const isAvailable = enabledActionTypes.has(event.type);
            const isPending = pendingActionKey === eventKey;
            const isBusy = pendingActionKey !== null;
            const milestoneTitle = getMilestoneTitle(
              order,
              event.milestoneId ?? null,
            );
            const label = milestoneTitle
              ? `${orderEventLabels[event.type]}: ${milestoneTitle}`
              : orderEventLabels[event.type];

            return (
              <li key={eventKey}>
                <Button
                  variant={
                    isAvailable ? actionVariant(event.type) : "outline"
                  }
                  size="sm"
                  showArrow={isAvailable}
                  className="w-full justify-between gap-3"
                  disabled={!isAvailable || isBusy}
                  onClick={() => {
                    if (event.type === "submit_milestone") {
                      handleSubmitMilestone(event.milestoneId ?? "");
                      return;
                    }

                    if (event.type === "request_milestone_changes") {
                      handleRequestChanges(event.milestoneId ?? "");
                      return;
                    }

                    void handleAction(event);
                  }}
                >
                  <span className="text-left">
                    {isPending ? "Working…" : label}
                  </span>
                  {!isAvailable ? (
                    <span className="shrink-0 text-[11px] font-normal text-white/50">
                      {eventAvailabilityLabel(event.type)}
                    </span>
                  ) : null}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="border-t border-white/10 pt-3 text-xs leading-5 text-white/50">
        Milestone approval, change requests, delivery and completion are
        enabled. Every action is re-checked by the server against the state
        machine. Dispute actions live in the dispute section.
      </p>
    </Card>
  );
}
