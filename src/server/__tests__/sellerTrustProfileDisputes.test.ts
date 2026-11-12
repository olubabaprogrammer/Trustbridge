import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
        `trustbridge-profile-disputes-${randomUUID()}.json`,
      ),
      "2026-11-06T12:00:00.000Z",
    ),
  };
});

import { POST as withdrawRoute } from "@/app/api/disputes/[id]/withdraw/route";
import {
  addSellerEvidence,
  amara,
  chiamaka,
  context,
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

describe("seller profile dispute journeys", () => {
  it("shows a buyer-upheld dispute in the public count and private view", async () => {
    const before = await publicProfile("biz_amara");
    const disputeId = await openDisputeOnThirdOrder();

    await addSellerEvidence(disputeId);
    const decision = await takeAndDecide(disputeId, {
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller could not complete the remaining milestone.",
    });
    expect(decision.status).toBe(200);

    const after = await publicProfile("biz_amara");
    expect(after.statistics.resolvedBuyerUpheld).toBe(
      before.statistics.resolvedBuyerUpheld + 1,
    );
    expect(after.statistics.completedCount).toBe(
      before.statistics.completedCount,
    );

    const record = await trackRecord(amara);
    expect(
      record.events.find(
        (event) => event.disputeOutcome === "buyer_upheld",
      ),
    ).toMatchObject({
      countedInPublicStats: true,
      countsToward: ["resolved_dispute"],
    });
  });

  it("changes nothing public when a dispute is withdrawn", async () => {
    const before = await publicProfile("biz_amara");
    const disputeId = await openDisputeOnThirdOrder();

    auth.getSessionUser.mockResolvedValue(chiamaka);
    const withdrawn = await withdrawRoute(
      new Request(
        `http://localhost/api/disputes/${disputeId}/withdraw`,
        { method: "POST" },
      ),
      context(disputeId),
    );
    expect(withdrawn.status).toBe(200);

    const after = await publicProfile("biz_amara");
    expect(after.statistics).toEqual(before.statistics);

    const record = await trackRecord(amara);
    expect(
      record.events.find(
        (event) => event.disputeOutcome === "withdrawn",
      ),
    ).toMatchObject({
      countedInPublicStats: false,
      countsToward: [],
    });
  });
});
