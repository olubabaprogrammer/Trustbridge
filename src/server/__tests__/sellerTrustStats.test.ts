import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  allTimeCompletedSummary,
  completedOrdersSummary,
  disputeSummary,
  largestOrderBand,
  memberSinceLabel,
  onTimeSummary,
  smallSampleSummary,
} from "../../lib/sellerTrustText";
import type {
  CompletionTiming,
  DisputeOutcome,
  SellerTrustEvent,
} from "../../types";
import {
  computeSellerTrustStats,
  isSellerTrustEventInWindow,
  subtractCalendarMonths,
} from "../sellerTrustStats";
import { closeAllDemoStores, createDemoStore, type DemoStore } from "../store";

const SELLER = "usr_seller_amara";

function completion(
  occurredAt: string,
  {
    sellerId = SELLER,
    timing = "on_time",
    orderValueKobo = 7_500_000,
    id = occurredAt,
  }: {
    sellerId?: string;
    timing?: CompletionTiming;
    orderValueKobo?: number;
    id?: string;
  } = {},
): SellerTrustEvent {
  return {
    id: `trust_${id}`,
    sourceKey: `order:${id}:completed`,
    sellerId,
    orderId: id,
    kind: "completed",
    occurredAt,
    recordedAt: occurredAt,
    note: "Buyer confirmed delivery.",
    timing,
    deadlineDate: occurredAt.slice(0, 10),
    deliveredDate: occurredAt.slice(0, 10),
    completedDate: occurredAt.slice(0, 10),
    orderValueKobo,
  };
}

function cancellation(
  occurredAt: string,
  id = occurredAt,
): SellerTrustEvent {
  return {
    id: `trust_cancelled_${id}`,
    sourceKey: `order:${id}:cancelled`,
    sellerId: SELLER,
    orderId: id,
    kind: "cancelled",
    occurredAt,
    recordedAt: occurredAt,
    note: "Order cancelled before funding.",
    cancelledBy: "buyer",
    fromStatus: "awaiting_funding",
  };
}

function dispute(
  occurredAt: string,
  outcome: DisputeOutcome,
  id = occurredAt,
): SellerTrustEvent {
  return {
    id: `trust_dispute_${id}`,
    sourceKey: `dispute:${id}:outcome`,
    sellerId: SELLER,
    orderId: `ord_${id}`,
    kind: "dispute",
    occurredAt,
    recordedAt: occurredAt,
    note: "Resolved.",
    disputeId: `dis_${id}`,
    outcome,
  };
}

describe("seller trust statistics", () => {
  it("computes the inclusive 12-month window in Lagos dates", async () => {
    expect(subtractCalendarMonths("2026-11-09", 12)).toBe("2025-11-09");
    expect(subtractCalendarMonths("2024-02-29", 12)).toBe("2023-02-28");
  });

  it.each([
    ["2025-11-08T22:30:00.000Z", 0],
    ["2025-11-08T23:30:00.000Z", 1],
    ["2026-11-09T22:30:00.000Z", 1],
    ["2026-11-09T23:30:00.000Z", 0],
  ])("applies the window boundary to %s", (occurredAt, expected) => {
    const stats = computeSellerTrustStats({
      events: [completion(occurredAt)],
      sellerId: SELLER,
      now: "2026-11-09T12:00:00.000Z",
    });

    expect(stats.completedCount).toBe(expected);
  });

  it.each(["completed", "cancelled", "dispute"] as const)(
    "applies the same occurredAt window edges to %s events",
    (kind) => {
      const makeEvent = (occurredAt: string) => {
        if (kind === "completed") {
          return completion(occurredAt);
        }

        return kind === "cancelled"
          ? cancellation(occurredAt)
          : dispute(occurredAt, "split");
      };

      expect(
        isSellerTrustEventInWindow(
          makeEvent("2025-11-08T22:30:00.000Z"),
          "2026-11-09T12:00:00.000Z",
        ),
      ).toBe(false);
      expect(
        isSellerTrustEventInWindow(
          makeEvent("2025-11-08T23:30:00.000Z"),
          "2026-11-09T12:00:00.000Z",
        ),
      ).toBe(true);
      expect(
        isSellerTrustEventInWindow(
          makeEvent("2026-11-09T22:30:00.000Z"),
          "2026-11-09T12:00:00.000Z",
        ),
      ).toBe(true);
      expect(
        isSellerTrustEventInWindow(
          makeEvent("2026-11-09T23:30:00.000Z"),
          "2026-11-09T12:00:00.000Z",
        ),
      ).toBe(false);
    },
  );

  it("counts completions, timing, value and all-time totals", async () => {
    const stats = computeSellerTrustStats({
      events: [
        completion("2026-09-01T12:00:00.000Z", {
          timing: "on_time",
          orderValueKobo: 7_500_000,
          id: "a",
        }),
        completion("2026-10-01T12:00:00.000Z", {
          timing: "late",
          orderValueKobo: 26_000_000,
          id: "b",
        }),
        completion("2024-01-01T12:00:00.000Z", {
          timing: "on_time",
          orderValueKobo: 1_000_000,
          id: "c",
        }),
        completion("2026-08-01T12:00:00.000Z", {
          sellerId: "usr_other",
          id: "d",
        }),
      ],
      sellerId: SELLER,
      now: "2026-11-09T12:00:00.000Z",
    });

    expect(stats).toMatchObject({
      completedCount: 2,
      onTimeCount: 1,
      lateCount: 1,
      largestCompletedOrderKobo: 26_000_000,
      allTimeCompletedCount: 3,
      smallSample: true,
      windowStartDate: "2025-11-09",
      windowEndDate: "2026-11-09",
    });
  });

  it("counts resolved disputes but excludes withdrawn outcomes", async () => {
    const stats = computeSellerTrustStats({
      events: [
        dispute("2026-01-01T12:00:00.000Z", "buyer_upheld", "a"),
        dispute("2026-02-01T12:00:00.000Z", "seller_upheld", "b"),
        dispute("2026-03-01T12:00:00.000Z", "split", "c"),
        dispute("2026-04-01T12:00:00.000Z", "withdrawn", "d"),
      ],
      sellerId: SELLER,
      now: "2026-11-09T12:00:00.000Z",
    });

    expect(stats).toMatchObject({
      resolvedBuyerUpheld: 1,
      resolvedSellerUpheld: 1,
      resolvedSplit: 1,
    });
  });

  it("never counts a withdrawn dispute in any resolved total", async () => {
    const stats = computeSellerTrustStats({
      events: [
        dispute("2026-04-01T12:00:00.000Z", "withdrawn", "withdrawn_only"),
      ],
      sellerId: SELLER,
      now: "2026-11-09T12:00:00.000Z",
    });

    expect([
      stats.resolvedBuyerUpheld,
      stats.resolvedSellerUpheld,
      stats.resolvedSplit,
    ]).toEqual([0, 0, 0]);
    expect(disputeSummary(stats)).toBe(
      "0 disputes resolved in the last 12 months: 0 for the buyer, 0 for the seller, 0 split. (0 completed orders in the same period)",
    );
  });

  it("marks three or more completed orders as a large enough sample", async () => {
    const stats = computeSellerTrustStats({
      events: [
        completion("2026-08-01T12:00:00.000Z", { id: "a" }),
        completion("2026-09-01T12:00:00.000Z", { id: "b" }),
        completion("2026-10-01T12:00:00.000Z", { id: "c" }),
      ],
      sellerId: SELLER,
      now: "2026-11-09T12:00:00.000Z",
    });

    expect(stats.smallSample).toBe(false);
  });
});

describe("seeded trust statistics aging", () => {
  let tempDir: string;
  let store: DemoStore;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-stats-"));
    store = createDemoStore(
      path.join(tempDir, "db.json"),
      "2026-11-06T12:00:00.000Z",
    );
  });

  afterEach(async () => {
    await closeAllDemoStores();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function statsAt(now: string, sellerId = SELLER) {
    return computeSellerTrustStats({
      events: await store.getSellerTrustEvents(),
      sellerId,
      now,
    });
  }

  it("honestly drops old work with exact seeded counts as the seed ages", async () => {
    const seed = await statsAt("2026-11-06T12:00:00.000Z");
    const plusTwo = await statsAt("2027-01-06T12:00:00.000Z");
    const plusSix = await statsAt("2027-05-06T12:00:00.000Z");

    expect([seed.completedCount, seed.onTimeCount]).toEqual([4, 3]);
    expect([plusTwo.completedCount, plusTwo.onTimeCount]).toEqual([3, 2]);
    expect([plusSix.completedCount, plusSix.onTimeCount]).toEqual([2, 1]);

    const tundeAtSeed = await statsAt(
      "2026-11-06T12:00:00.000Z",
      "usr_seller_tunde",
    );
    const tundePlusTwo = await statsAt("2027-01-06T12:00:00.000Z", "usr_seller_tunde");
    const tundePlusSix = await statsAt("2027-05-06T12:00:00.000Z", "usr_seller_tunde");

    expect([tundeAtSeed.completedCount, tundeAtSeed.onTimeCount]).toEqual([
      2, 1,
    ]);
    expect([tundePlusTwo.completedCount, tundePlusTwo.onTimeCount]).toEqual([
      2, 1,
    ]);
    expect([tundePlusSix.completedCount, tundePlusSix.onTimeCount]).toEqual([
      1, 0,
    ]);

    const ngozi = await statsAt("2026-11-06T12:00:00.000Z", "usr_seller_ngozi");
    expect([ngozi.completedCount, ngozi.onTimeCount]).toEqual([0, 0]);
  });

  it("keeps the all-time count independent of the window", async () => {
    expect((await statsAt("2026-11-06T12:00:00.000Z")).allTimeCompletedCount).toBe(4);
    expect((await statsAt("2027-05-06T12:00:00.000Z")).allTimeCompletedCount).toBe(4);
  });
});

describe("seller trust public wording", () => {
  const base = {
    sellerId: SELLER,
    windowStartDate: "2025-11-09",
    windowEndDate: "2026-11-09",
    completedCount: 4,
    onTimeCount: 3,
    lateCount: 1,
    resolvedBuyerUpheld: 1,
    resolvedSellerUpheld: 1,
    resolvedSplit: 1,
    largestCompletedOrderKobo: 7_500_000,
    allTimeCompletedCount: 9,
    smallSample: false,
  };

  it("formats member since as a labelled month and year", async () => {
    expect(memberSinceLabel("2025-11-03")).toBe(
      "Member since November 2025",
    );
    expect(memberSinceLabel(null)).toBe("Member since not available");
  });

  it("matches the approved small-sample sentences exactly", async () => {
    expect(smallSampleSummary(0)).toBe(
      "New seller, no completed orders yet",
    );
    expect(smallSampleSummary(1)).toBe(
      "New seller, 1 completed order so far",
    );
    expect(smallSampleSummary(2)).toBe(
      "New seller, 2 completed orders so far",
    );
    expect(smallSampleSummary(3)).toBeNull();
  });

  it("matches the approved on-time sentences exactly", async () => {
    expect(onTimeSummary(base)).toBe(
      "On time for 3 of 4 completed orders in the last 12 months (75%)",
    );
    expect(onTimeSummary({ ...base, completedCount: 2, onTimeCount: 1 })).toBe(
      "On-time delivery: 1 of 2 completed orders so far — too few to show a rate.",
    );
    expect(onTimeSummary({ ...base, completedCount: 1, onTimeCount: 1 })).toBe(
      "On-time delivery: 1 of 1 completed order so far — too few to show a rate.",
    );
    expect(onTimeSummary({ ...base, completedCount: 0, onTimeCount: 0 })).toBe(
      "No completed orders yet, so there is no on-time rate.",
    );
  });

  it("states completed counts and all-time totals separately", async () => {
    expect(completedOrdersSummary(base)).toBe(
      "4 completed orders in the last 12 months",
    );
    expect(allTimeCompletedSummary(base)).toBe(
      "All time: 9 completed orders since joining",
    );
    expect(completedOrdersSummary({ ...base, completedCount: 1 })).toBe(
      "1 completed order in the last 12 months",
    );
    expect(completedOrdersSummary({ ...base, completedCount: 0 })).toBe(
      "0 completed orders in the last 12 months",
    );
    expect(
      allTimeCompletedSummary({ ...base, allTimeCompletedCount: 0 }),
    ).toBe("All time: 0 completed orders since joining");
  });

  it("lists resolved dispute outcomes without percentages", async () => {
    expect(disputeSummary(base)).toBe(
      "3 disputes resolved in the last 12 months: 1 for the buyer, 1 for the seller, 1 split. (4 completed orders in the same period)",
    );
    expect(
      disputeSummary({
        ...base,
        resolvedBuyerUpheld: 1,
        resolvedSellerUpheld: 0,
        resolvedSplit: 0,
        completedCount: 1,
      }),
    ).toBe(
      "1 dispute resolved in the last 12 months: 1 for the buyer, 0 for the seller, 0 split. (1 completed order in the same period)",
    );
    expect(
      disputeSummary({
        ...base,
        resolvedBuyerUpheld: 0,
        resolvedSellerUpheld: 2,
        resolvedSplit: 0,
      }),
    ).toBe(
      "2 disputes resolved in the last 12 months: 0 for the buyer, 2 for the seller, 0 split. (4 completed orders in the same period)",
    );
    expect(
      disputeSummary({
        ...base,
        resolvedBuyerUpheld: 0,
        resolvedSellerUpheld: 0,
        resolvedSplit: 1,
      }),
    ).toBe(
      "1 dispute resolved in the last 12 months: 0 for the buyer, 0 for the seller, 1 split. (4 completed orders in the same period)",
    );
  });

  it("uses the approved largest-order bands at every boundary", async () => {
    expect(largestOrderBand(null)).toBeNull();
    expect(largestOrderBand(4_999_900)).toBe("Under ₦50k");
    expect(largestOrderBand(5_000_000)).toBe("₦50k–₦99,999");
    expect(largestOrderBand(9_999_900)).toBe("₦50k–₦99,999");
    expect(largestOrderBand(10_000_000)).toBe("₦100k–₦249,999");
    expect(largestOrderBand(24_999_900)).toBe("₦100k–₦249,999");
    expect(largestOrderBand(25_000_000)).toBe("₦250k–₦499,999");
    expect(largestOrderBand(49_999_900)).toBe("₦250k–₦499,999");
    expect(largestOrderBand(50_000_000)).toBe("₦500k–₦999,999");
    expect(largestOrderBand(99_999_900)).toBe("₦500k–₦999,999");
    expect(largestOrderBand(100_000_000)).toBe("₦1m+");
  });
});
