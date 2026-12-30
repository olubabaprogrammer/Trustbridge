import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// No session cookie: these requests are anonymous.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-seller-public-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { GET as getDirectory } from "@/app/api/sellers/route";
import {
  GET as getProfile,
} from "@/app/api/sellers/[businessId]/profile/route";
import { disputeSummary, largestOrderBand, onTimeSummary } from "@/lib/sellerTrustText";
import { computeSellerTrustStats } from "@/server/sellerTrustStats";
import { demoStore } from "@/server/store";
import { businesses } from "@/data/businesses";
import { disputes } from "@/data/disputes";
import { historicalOrders } from "@/data/historicalOrders";
import { orders } from "@/data/orders";
import { users } from "@/data/users";
import type { PublicSellerProfile } from "@/types/sellers";

const NOW = "2026-11-06T12:00:00.000Z";

function profileContext(businessId: string) {
  return { params: Promise.resolve({ businessId }) };
}

function collect(value: unknown, keys = new Set<string>(), strings = new Set<string>(), numbers = new Set<number>()) {
  if (typeof value === "string") {
    strings.add(value);
  } else if (typeof value === "number") {
    numbers.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) {
      collect(item, keys, strings, numbers);
    }
  } else if (typeof value === "object" && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      keys.add(key);
      collect(item, keys, strings, numbers);
    }
  }

  return { keys, strings, numbers };
}

function seededPrivateStrings(): string[] {
  return [
    ...users.flatMap((user) => [
      user.id,
      user.fullName,
      user.email,
    ]),
    ...orders.flatMap((order) => [
      order.id,
      order.reference,
      order.title,
    ]),
    ...historicalOrders.flatMap((order) => [
      order.id,
      order.reference,
      order.title,
    ]),
    ...disputes.flatMap((item) => [
      item.description,
      item.decision?.explanation ?? "",
    ]),
  ].filter(Boolean);
}

function seededAmounts(): number[] {
  return [
    ...orders.map((order) => order.totalAmountKobo),
    ...historicalOrders.map((order) => order.totalAmountKobo),
    ...disputes.flatMap((item) => [
      item.heldAtOpeningKobo,
      item.decision?.amountKobo ?? 0,
      item.decision?.releaseKobo ?? 0,
      item.decision?.refundKobo ?? 0,
    ]),
  ].filter((amount) => amount > 0);
}

function expectNoPrivateData(payload: unknown) {
  const collected = collect(payload);
  const json = JSON.stringify(payload);

  for (const value of seededPrivateStrings()) {
    expect(json).not.toContain(value);
  }

  for (const key of [
    "buyerId",
    "sellerId",
    "ownerId",
    "email",
    "fullName",
    "totalAmountKobo",
    "orderValueKobo",
    "amountKobo",
    "auditLog",
    "milestones",
    "evidence",
    "description",
  ]) {
    expect(collected.keys.has(key)).toBe(false);
  }

  for (const amount of seededAmounts()) {
    expect(collected.numbers.has(amount)).toBe(false);
  }
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
  await demoStore.reset(NOW);
});

afterEach(async () => {
  vi.useRealTimers();
});

describe("public seller API", () => {
  it("lists all three sellers anonymously", async () => {
    const response = await getDirectory(
      new Request("http://localhost/api/sellers"),
    );
    const body = (await response.json()) as {
      sellers: PublicSellerProfile[];
    };

    expect(response.status).toBe(200);
    expect(body.sellers.map((seller) => seller.businessId)).toEqual(
      businesses.map((business) => business.id),
    );
  });

  it("serves a profile anonymously by business id", async () => {
    const response = await getProfile(
      new Request("http://localhost/api/sellers/biz_amara/profile"),
      profileContext("biz_amara"),
    );

    expect(response.status).toBe(200);
  });

  it("contains no private seeded data in the directory or profile", async () => {
    const directory = await getDirectory(
      new Request("http://localhost/api/sellers"),
    );
    const profile = await getProfile(
      new Request("http://localhost/api/sellers/biz_amara/profile"),
      profileContext("biz_amara"),
    );

    expectNoPrivateData(await directory.json());
    expectNoPrivateData(await profile.json());
  });

  it("renders Ngozi with no events and the cold-start message", async () => {
    const response = await getProfile(
      new Request("http://localhost/api/sellers/biz_ngozi/profile"),
      profileContext("biz_ngozi"),
    );
    const body = (await response.json()) as PublicSellerProfile;

    expect(response.status).toBe(200);
    expect(body.statistics.completedCount).toBe(0);
    expect(body.statistics.allTimeCompleted).toEqual({
      count: 0,
      label: "All time: 0 completed orders since joining",
    });
    expect(body.statistics.summaries.onTime).toBe(
      "No completed orders yet, so there is no on-time rate.",
    );
    expect(body.statistics.smallSampleMessage).toBe(
      "New seller, no completed orders yet",
    );
    expect(
      body.verification.checks.filter(
        (check) => check.status === "demo_verified",
      ),
    ).toHaveLength(1);
  });

  it("renders Tunde's unverified checks", async () => {
    const response = await getProfile(
      new Request("http://localhost/api/sellers/biz_tunde/profile"),
      profileContext("biz_tunde"),
    );
    const body = (await response.json()) as PublicSellerProfile;

    expect(response.status).toBe(200);
    expect(body.verification.simulated).toBe(true);
    expect(
      body.verification.checks.every(
        (check) => check.status === "unverified",
      ),
    ).toBe(true);
    expect(body.statistics.smallSampleMessage).toBe(
      "New seller, 2 completed orders so far",
    );
  });

  it("matches statistics to the derivation from the seller events", async () => {
    const profile = await getProfile(
      new Request("http://localhost/api/sellers/biz_amara/profile"),
      profileContext("biz_amara"),
    );
    const body = (await profile.json()) as PublicSellerProfile;
    const seller = users.find((user) => user.businessId === "biz_amara");
    const expected = computeSellerTrustStats({
      events: await demoStore.getSellerTrustEvents(),
      sellerId: seller?.id ?? "",
      now: NOW,
    });

    expect(body.memberSince).toBe(seller?.createdAt.slice(0, 10));
    expect(body.memberSinceLabel).toBe("Member since November 2025");
    expect(body.statistics).toEqual({
      sampleSize: expected.completedCount,
      period: {
        startDate: expected.windowStartDate,
        endDate: expected.windowEndDate,
      },
      completedCount: expected.completedCount,
      onTimeCount: expected.onTimeCount,
      lateCount: expected.lateCount,
      resolvedBuyerUpheld: expected.resolvedBuyerUpheld,
      resolvedSellerUpheld: expected.resolvedSellerUpheld,
      resolvedSplit: expected.resolvedSplit,
      largestOrderBand: largestOrderBand(expected.largestCompletedOrderKobo),
      allTimeCompleted: {
        count: expected.allTimeCompletedCount,
        label: `All time: ${expected.allTimeCompletedCount} completed orders since joining`,
      },
      smallSample: expected.smallSample,
      smallSampleMessage:
        expected.completedCount === 0
          ? "New seller, no completed orders yet"
          : expected.completedCount < 3
            ? `New seller, ${expected.completedCount} completed orders so far`
            : null,
      summaries: {
        onTime: onTimeSummary(expected),
        completedOrders: `${expected.completedCount} completed orders in the last 12 months`,
        disputes: disputeSummary(expected),
      },
    });
  });

  it("returns 404 for an unknown business with a clear message", async () => {
    const response = await getProfile(
      new Request("http://localhost/api/sellers/biz_missing/profile"),
      profileContext("biz_missing"),
    );
    const body = (await response.json()) as {
      error: string;
      code: string;
    };

    expect(response.status).toBe(404);
    expect(body.code).toBe("BUSINESS_NOT_FOUND");
    expect(body.error).toContain("Business not found.");
    expect(body.error).toContain("try again");
  });

  it("rejects a user id used as the public key", async () => {
    const response = await getProfile(
      new Request("http://localhost/api/sellers/usr_seller_amara/profile"),
      profileContext("usr_seller_amara"),
    );

    expect(response.status).toBe(404);
  });
});
