import {
  getSellerTrustWindow,
  isSellerTrustEventInWindow,
} from "@/server/sellerTrustStats";
import type { RepositoryClient } from "@/server/repository/types";
import type {
  SellerTrackRecord,
  SellerTrackRecordEvent,
} from "@/types/sellers";

export async function buildSellerTrackRecord(
  store: RepositoryClient,
  sellerId: string,
  now: string,
): Promise<SellerTrackRecord | null> {
  const seller = (await store.getUsers()).find(
    (user) => user.role === "seller" && user.id === sellerId,
  );

  if (!seller) {
    return null;
  }

  const events = (
    await Promise.all(
      (await store.getSellerTrustEventsBySellerId(sellerId)).map(
        async (event): Promise<SellerTrackRecordEvent> => {
      const order = await store.getOrder(event.orderId);
      const inWindow = isSellerTrustEventInWindow(event, now);
      const base = {
        id: event.id,
        orderReference: order?.reference ?? null,
        orderTitle: order?.title ?? null,
        orderValueKobo: order?.totalAmountKobo ?? null,
        occurredAt: event.occurredAt,
        recordedAt: event.recordedAt,
      };

      if (event.kind === "completed") {
        return {
          ...base,
          kind: "completed",
          countedInPublicStats: inWindow,
          countsToward: inWindow
            ? [
                "completed",
                ...(event.timing === "on_time"
                  ? (["on_time"] as const)
                  : []),
              ]
            : [],
          reason: inWindow
            ? `Counted as a completed order in the 12-month window${
                event.timing === "on_time" ? " and on time" : ""
              }.`
            : "Not counted in the current window: outside the last 12 months; still included in the all-time completed total.",
          timing: event.timing,
          deadlineDate: event.deadlineDate,
          deliveredDate: event.deliveredDate,
          completedDate: event.completedDate,
        };
      }

      if (event.kind === "cancelled") {
        return {
          ...base,
          kind: "cancelled",
          countedInPublicStats: false,
          countsToward: [],
          reason:
            "Not counted: cancellation before funding is neutral for the seller track record.",
          cancelledBy: event.cancelledBy,
          fromStatus: event.fromStatus,
        };
      }

      const withdrawn = event.outcome === "withdrawn";

      return {
        ...base,
        kind: "dispute",
        countedInPublicStats: inWindow && !withdrawn,
        countsToward:
          inWindow && !withdrawn ? ["resolved_dispute"] : [],
        reason: withdrawn
          ? "Not counted: withdrawn disputes are private and excluded from public statistics."
          : inWindow
            ? `Counted as a resolved dispute (${event.outcome}) in the 12-month window; not counted as completed or on time.`
            : "Not counted in the current window: the dispute outcome is outside the last 12 months.",
        disputeOutcome: event.outcome,
      };
        },
      ),
    )
  ).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  return {
    seller: {
      sellerId: seller.id,
      businessId: seller.businessId,
      sellerName: seller.fullName,
    },
    generatedAt: now,
    window: getSellerTrustWindow(now),
    events,
  };
}
