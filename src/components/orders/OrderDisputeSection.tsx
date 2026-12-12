"use client";

import { Alert } from "@/components/ui/Alert";
import { DisputeCard } from "@/components/orders/DisputeCard";
import { OpenDisputeForm } from "@/components/orders/OpenDisputeForm";
import { isDisputeOpen } from "@/lib/disputeLabels";
import type { Dispute, Order, User } from "@/types";

export function OrderDisputeSection({
  order,
  user,
  userNames,
  disputes,
  disputesError,
  onChanged,
}: {
  order: Order;
  user: User;
  userNames: Map<string, string>;
  disputes: Dispute[];
  disputesError: string | null;
  onChanged: () => void;
}) {
  const isParty =
    (user.role === "buyer" && order.buyerId === user.id) ||
    (user.role === "seller" && order.sellerId === user.id);
  const hasOpenDispute = disputes.some((dispute) =>
    isDisputeOpen(dispute.status),
  );
  const canOpen =
    isParty &&
    (order.status === "in_progress" ||
      order.status === "awaiting_delivery") &&
    !hasOpenDispute;
  const sortedDisputes = [...disputes].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  if (
    order.status !== "disputed" &&
    sortedDisputes.length === 0 &&
    !canOpen
  ) {
    return null;
  }

  return (
    <section className="space-y-4">
      {order.status === "disputed" ? (
        <Alert variant="warning" className="space-y-1">
          <p className="font-semibold text-ink-900">
            This order is disputed and the money is frozen.
          </p>
          <p className="font-normal text-ink-900/80">
            The simulated held funds stay frozen until an independent reviewer
            takes the case and makes a final decision. The reviewer&apos;s
            decision and explanation are shown to both parties. No real money
            moves.
          </p>
        </Alert>
      ) : null}

      {disputesError ? (
        <Alert variant="error">
          Could not load disputes: {disputesError} Reload the page to try
          again.
        </Alert>
      ) : null}

      {canOpen ? (
        <OpenDisputeForm order={order} onOpened={onChanged} />
      ) : null}

      {sortedDisputes.map((dispute) => (
        <DisputeCard
          key={dispute.id}
          order={order}
          user={user}
          userNames={userNames}
          dispute={dispute}
          onChanged={onChanged}
        />
      ))}
    </section>
  );
}
