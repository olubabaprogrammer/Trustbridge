import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SellerTrustEvent } from "@/types";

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
        `trustbridge-profile-outcomes-${randomUUID()}.json`,
      ),
      "2026-11-06T12:00:00.000Z",
    ),
  };
});

import { demoStore } from "@/server/store";
import {
  addSellerEvidence,
  amara,
  NOW,
  openDisputeOnThirdOrder,
  publicProfile,
  resetStore,
  SECRET,
  takeAndDecide,
  trackRecord,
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

describe("seller profile resolved-outcome journeys", () => {
  it("shows seller-upheld and split only in resolved disputes", async () => {
    const before = await publicProfile("biz_amara");
    const releaseId = await openDisputeOnThirdOrder();
    await addSellerEvidence(releaseId);
    const release = await takeAndDecide(releaseId, {
      action: "release",
      amountKobo: 6_000_000,
      explanation: "The seller delivered the agreed work.",
    });
    expect(release.status).toBe(200);

    const afterRelease = await publicProfile("biz_amara");
    expect(afterRelease.statistics.resolvedSellerUpheld).toBe(
      before.statistics.resolvedSellerUpheld + 1,
    );
    expect(afterRelease.statistics.completedCount).toBe(
      before.statistics.completedCount,
    );
    expect(afterRelease.statistics.onTimeCount).toBe(
      before.statistics.onTimeCount,
    );

    const releaseRecord = await trackRecord(amara);
    expect(
      releaseRecord.events.find(
        (event) => event.disputeOutcome === "seller_upheld",
      ),
    ).toMatchObject({
      countedInPublicStats: true,
      countsToward: ["resolved_dispute"],
    });

    await resetStore();
    const splitBefore = await publicProfile("biz_amara");
    const splitId = await openDisputeOnThirdOrder();
    await addSellerEvidence(splitId);
    const split = await takeAndDecide(splitId, {
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 4_000_000,
      refundKobo: 2_000_000,
      explanation: "Both sides share responsibility.",
    });
    expect(split.status).toBe(200);

    const afterSplit = await publicProfile("biz_amara");
    expect(afterSplit.statistics.resolvedSplit).toBe(
      splitBefore.statistics.resolvedSplit + 1,
    );
    expect(afterSplit.statistics.completedCount).toBe(
      splitBefore.statistics.completedCount,
    );

    const splitRecord = await trackRecord(amara);
    expect(
      splitRecord.events.find(
        (event) => event.disputeOutcome === "split",
      ),
    ).toMatchObject({
      countedInPublicStats: true,
      countsToward: ["resolved_dispute"],
    });
  });

  it("reports what happens when shape-valid store events are tampered", async () => {
    const before = await publicProfile("biz_amara");
    const tampered: SellerTrustEvent = {
      id: "trust_tampered",
      sourceKey: "tampered:completed",
      sellerId: amara.id,
      orderId: "ord_missing",
      kind: "completed",
      occurredAt: NOW,
      recordedAt: NOW,
      note: "Tampered event.",
      timing: "on_time",
      deadlineDate: "2026-11-06",
      deliveredDate: "2026-11-06",
      completedDate: "2026-11-06",
      orderValueKobo: 1_000_000,
    };

    await expect(
      demoStore.appendSellerTrustEvent(tampered),
    ).rejects.toMatchObject({
      code: "REPOSITORY_CONSTRAINT_VIOLATION",
      resource: "seller trust event",
    });
    await expect(
      demoStore.appendSellerTrustEvent(tampered),
    ).rejects.toMatchObject({
      code: "REPOSITORY_CONSTRAINT_VIOLATION",
      resource: "seller trust event",
    });

    const after = await publicProfile("biz_amara");
    expect(after.statistics.completedCount).toBe(
      before.statistics.completedCount,
    );

    const record = await trackRecord(amara);
    expect(
      record.events.find((event) => event.id === "trust_tampered"),
    ).toBeUndefined();
  });
});
