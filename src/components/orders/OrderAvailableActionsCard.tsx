"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { orderEventLabels } from "@/lib/orderLabels";
import type { Order, OrderEvent, OrderEventType } from "@/types";
import {
  actionVariant,
  enabledActionTypes,
  eventAvailabilityLabel,
  getMilestoneTitle,
} from "@/components/orders/orderDetailHelpers";

// Both of these cancel the order for good, so they ask first.
const confirmations: Partial<
  Record<OrderEventType, { title: string; body: string; confirm: string; back: string }>
> = {
  cancel_order: {
    title: "Cancel this order?",
    body: "The order will be cancelled for both the buyer and the seller. This cannot be undone.",
    confirm: "Yes, cancel order",
    back: "Keep order",
  },
  decline_agreement: {
    title: "Decline this agreement?",
    body: "Declining cancels the order for both the buyer and the seller. This cannot be undone.",
    confirm: "Yes, decline",
    back: "Go back",
  },
};

export function OrderAvailableActionsCard({
  order,
  availableEvents,
  pendingActionKey,
  handleAction,
  handleRequestChanges,
  handleSubmitMilestone,
}: {
  order: Order;
  availableEvents: OrderEvent[];
  pendingActionKey: string | null;
  handleAction: (event: OrderEvent) => Promise<void>;
  handleRequestChanges: (milestoneId: string) => Promise<void>;
  handleSubmitMilestone: (milestoneId: string) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState<OrderEvent | null>(null);
  const confirmation = confirming ? confirmations[confirming.type] : undefined;

  return (
    <Card className="space-y-3">
      <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
        What you can do now
      </h2>

      {availableEvents.length === 0 ? (
        <p className="text-sm text-ink-600">
          Nothing for now. You will see your options here when it is your turn.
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
                  size="lg"
                  showArrow={
                    isAvailable && actionVariant(event.type) === "primary"
                  }
                  className="w-full [&>span:first-child]:flex-1"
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

                    if (confirmations[event.type]) {
                      setConfirming(event);
                      return;
                    }

                    void handleAction(event);
                  }}
                >
                  <span className="flex items-center justify-between gap-3 text-left">
                    <span>{isPending ? "Working…" : label}</span>
                    {!isAvailable ? (
                      <span className="shrink-0 text-sm font-normal text-ink-600">
                        {eventAvailabilityLabel(event.type)}
                      </span>
                    ) : null}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {confirming && confirmation ? (
        <Modal
          isOpen
          onClose={() => setConfirming(null)}
          title={confirmation.title}
        >
          <p className="text-base leading-6 text-ink-600">{confirmation.body}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={() => setConfirming(null)}>
              {confirmation.back}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirming(null);
                void handleAction(confirming);
              }}
            >
              {confirmation.confirm}
            </Button>
          </div>
        </Modal>
      ) : null}
    </Card>
  );
}
