import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Order } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");

  return {
    ...actual,
    demoStore: actual.createDemoStore(
      path.join(
        tmpdir(),
        `trustbridge-profile-completion-${randomUUID()}.json`,
      ),
      "2026-11-06T12:00:00.000Z",
    ),
  };
});

import { demoStore } from "@/server/store";
import {
  confirmDelivery,
  david,
  NOW,
  publicProfile,
  resetStore,
  SECRET,
  trackRecord,
  tunde,
} from "./helpers/profileJourney";

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", SECRET);
  auth.getSessionUser.mockReset();
  await resetStore();
});

afterEach(async () => {
  vi.useRealTimers();
});

describe("seller profile completion journeys", () => {
  it("shows an on-time completion on the public profile and private view", async () => {
    const before = await publicProfile("biz_tunde");
    const response = await confirmDelivery("ord_1004", david);
    const after = await publicProfile("biz_tunde");

    expect(response.status).toBe(200);
    expect(after.statistics.completedCount).toBe(
      before.statistics.completedCount + 1,
    );
    expect(after.statistics.onTimeCount).toBe(
      before.statistics.onTimeCount + 1,
    );

    const record = await trackRecord(tunde);
    expect(
      record.events.find(
        (event) => event.orderReference === "TB-2026-1004",
      ),
    ).toMatchObject({
      kind: "completed",
      countedInPublicStats: true,
      timing: "on_time",
    });
  });

  it("shows a late completion as late, not on time", async () => {
    const seed = await demoStore.getOrder("ord_1004");
    if (!seed) {
      throw new Error("Expected the seeded order.");
    }

    const lateOrder: Order = {
      ...seed,
      id: "ord_late",
      reference: "TB-LATE-1004",
      status: "awaiting_delivery",
      agreement: seed.agreement
        ? {
            ...seed.agreement,
            id: "agr_late",
            orderId: "ord_late",
            milestones: seed.agreement.milestones.map((milestone, index) => ({
              ...milestone,
              id: `ms_late_${index + 1}`,
              agreementId: "agr_late",
              orderId: "ord_late",
            })),
          }
        : null,
      auditLog: [
        {
          id: "aud_late_marked",
          orderId: "ord_late",
          actorId: tunde.id,
          actorRole: "seller",
          action: "delivery.marked",
          event: "mark_delivered",
          description: "Seller marked delivered late.",
          milestoneId: null,
          fromStatus: "in_progress",
          toStatus: "awaiting_delivery",
          createdAt: "2026-10-30T09:00:00.000Z",
        },
      ],
    };
    await demoStore.createOrder(lateOrder);

    const before = await publicProfile("biz_tunde");
    expect((await confirmDelivery("ord_late", david)).status).toBe(200);
    const after = await publicProfile("biz_tunde");

    expect(after.statistics.lateCount).toBe(
      before.statistics.lateCount + 1,
    );
    expect(after.statistics.onTimeCount).toBe(before.statistics.onTimeCount);

    const record = await trackRecord(tunde);
    expect(
      record.events.find(
        (event) => event.orderReference === "TB-LATE-1004",
      ),
    ).toMatchObject({ kind: "completed", timing: "late" });
  });

  it("shows the small-sample message for a new seller", async () => {
    expect((await publicProfile("biz_ngozi")).statistics.smallSampleMessage).toBe(
      "New seller, no completed orders yet",
    );
  });

  it("counts the same completion only once", async () => {
    const before = await publicProfile("biz_tunde");
    const first = await confirmDelivery("ord_1004", david);
    const second = await confirmDelivery("ord_1004", david);
    const after = await publicProfile("biz_tunde");

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(after.statistics.completedCount).toBe(
      before.statistics.completedCount + 1,
    );

    const record = await trackRecord(tunde);
    expect(
      record.events.filter(
        (event) => event.orderReference === "TB-2026-1004",
      ),
    ).toHaveLength(1);
  });
});
