import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Order, SellerTrustEvent, User } from "@/types";

const auth = vi.hoisted(() => ({ getDemoUser: vi.fn() }));

vi.mock("@/lib/demoSession", () => ({ getDemoUser: auth.getDemoUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-profile-journey-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import {
  GET as getProfileRoute,
} from "@/app/api/sellers/[businessId]/profile/route";
import {
  GET as getTrackRecordRoute,
} from "@/app/api/seller/track-record/route";
import { POST as confirmDeliveryRoute } from "@/app/api/orders/[id]/actions/route";
import { POST as openDisputeRoute } from "@/app/api/orders/[id]/disputes/route";
import { POST as evidenceRoute } from "@/app/api/disputes/[id]/evidence/route";
import { POST as takeRoute } from "@/app/api/disputes/[id]/take/route";
import { POST as decideRoute } from "@/app/api/disputes/[id]/decide/route";
import { POST as withdrawRoute } from "@/app/api/disputes/[id]/withdraw/route";
import { demoStore } from "@/server/store";
import type { PublicSellerProfile, SellerTrackRecord } from "@/types/sellers";

const NOW = "2026-11-06T12:00:00.000Z";
const SECRET = "test-payment-webhook-secret";

const amara: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  createdAt: "2025-11-03T08:30:00.000Z",
};
const tunde: User = {
  id: "usr_seller_tunde",
  fullName: "Tunde Balogun",
  email: "tunde@tundestudio.example",
  role: "seller",
  businessId: "biz_tunde",
  createdAt: "2025-08-19T10:00:00.000Z",
};
const chiamaka: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  createdAt: "2026-01-14T14:20:00.000Z",
};
const david: User = {
  id: "usr_buyer_david",
  fullName: "David Adeyemi",
  email: "david.adeyemi@example.com",
  role: "buyer",
  businessId: null,
  createdAt: "2025-12-02T09:45:00.000Z",
};
const kemi: User = {
  id: "usr_reviewer_kemi",
  fullName: "Kemi Lawal",
  email: "kemi@trustbridge.example",
  role: "reviewer",
  businessId: null,
  createdAt: "2025-07-01T07:00:00.000Z",
};

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

function jsonRequest(path: string, body: unknown) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function publicProfile(businessId: string) {
  const response = await getProfileRoute(
    new Request(`http://localhost/api/sellers/${businessId}/profile`),
    { params: Promise.resolve({ businessId }) },
  );
  const body = (await response.json()) as PublicSellerProfile;

  expect(response.status).toBe(200);
  return body;
}

async function trackRecord(user: User, sellerId?: string) {
  auth.getDemoUser.mockResolvedValue(user);
  const response = await getTrackRecordRoute(
    new Request(
      `http://localhost/api/seller/track-record${
        sellerId ? `?sellerId=${sellerId}` : ""
      }`,
    ),
  );
  const body = (await response.json()) as SellerTrackRecord;

  expect(response.status).toBe(200);
  return body;
}

async function confirmDelivery(orderId: string, buyer: User) {
  auth.getDemoUser.mockResolvedValue(buyer);
  return confirmDeliveryRoute(
    jsonRequest(`/api/orders/${orderId}/actions`, {
      type: "confirm_delivery",
    }),
    context(orderId),
  );
}

async function openDisputeOnThirdOrder() {
  auth.getDemoUser.mockResolvedValue(chiamaka);
  const response = await openDisputeRoute(
    jsonRequest("/api/orders/ord_1003/disputes", {
      reasonCategory: "work_not_delivered",
      description: "The remaining work was not delivered.",
    }),
    context("ord_1003"),
  );

  expect(response.status).toBe(201);
  const body = (await response.json()) as { dispute: { id: string } };
  return body.dispute.id;
}

async function addSellerEvidence(disputeId: string) {
  auth.getDemoUser.mockResolvedValue(amara);
  const response = await evidenceRoute(
    jsonRequest(`/api/disputes/${disputeId}/evidence`, {
      description: "The seller's account of the work.",
    }),
    context(disputeId),
  );

  expect(response.status).toBe(200);
}

async function takeAndDecide(disputeId: string, body: unknown) {
  auth.getDemoUser.mockResolvedValue(kemi);
  const taken = await takeRoute(
    new Request(`http://localhost/api/disputes/${disputeId}/take`, {
      method: "POST",
    }),
    context(disputeId),
  );
  expect(taken.status).toBe(200);

  return decideRoute(
    jsonRequest(`/api/disputes/${disputeId}/decide`, body),
    context(disputeId),
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", SECRET);
  auth.getDemoUser.mockReset();
  demoStore.reset(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("public and private seller profile journeys", () => {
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
    const row = record.events.find(
      (event) => event.orderReference === "TB-2026-1004",
    );

    expect(row).toMatchObject({
      kind: "completed",
      countedInPublicStats: true,
      timing: "on_time",
    });
    expect(row?.reason).toContain("Counted");
  });

  it("shows a late completion as late, not on time", async () => {
    const seed = demoStore.getOrder("ord_1004");
    if (!seed) {
      throw new Error("Expected the seeded order.");
    }

    const lateOrder: Order = {
      ...seed,
      id: "ord_late",
      reference: "TB-LATE-1004",
      status: "awaiting_delivery",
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
    demoStore.createOrder(lateOrder);

    const before = await publicProfile("biz_tunde");
    const response = await confirmDelivery("ord_late", david);
    const after = await publicProfile("biz_tunde");

    expect(response.status).toBe(200);
    expect(after.statistics.lateCount).toBe(before.statistics.lateCount + 1);
    expect(after.statistics.onTimeCount).toBe(before.statistics.onTimeCount);

    const record = await trackRecord(tunde);
    expect(
      record.events.find((event) => event.orderReference === "TB-LATE-1004"),
    ).toMatchObject({ kind: "completed", timing: "late" });
  });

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
    expect(after.statistics.completedCount).toBe(before.statistics.completedCount);

    const record = await trackRecord(amara);
    expect(
      record.events.find((event) => event.disputeOutcome === "buyer_upheld"),
    ).toMatchObject({
      countedInPublicStats: true,
      countsToward: ["resolved_dispute"],
    });
  });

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
    expect(afterRelease.statistics.onTimeCount).toBe(before.statistics.onTimeCount);

    const releaseRecord = await trackRecord(amara);
    expect(
      releaseRecord.events.find(
        (event) => event.disputeOutcome === "seller_upheld",
      ),
    ).toMatchObject({
      countedInPublicStats: true,
      countsToward: ["resolved_dispute"],
    });

    demoStore.reset(NOW);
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

    const record = await trackRecord(amara);
    expect(
      record.events.find((event) => event.disputeOutcome === "split"),
    ).toMatchObject({
      countedInPublicStats: true,
      countsToward: ["resolved_dispute"],
    });
  });

  it("changes nothing public when a dispute is withdrawn", async () => {
    const before = await publicProfile("biz_amara");
    const disputeId = await openDisputeOnThirdOrder();

    auth.getDemoUser.mockResolvedValue(chiamaka);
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
      record.events.find((event) => event.disputeOutcome === "withdrawn"),
    ).toMatchObject({
      countedInPublicStats: false,
      countsToward: [],
    });
  });

  it("shows the small-sample message for a new seller", async () => {
    const profile = await publicProfile("biz_ngozi");

    expect(profile.statistics.smallSampleMessage).toBe(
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
      record.events.filter((event) => event.orderReference === "TB-2026-1004"),
    ).toHaveLength(1);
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

    expect(demoStore.appendSellerTrustEvent(tampered).appended).toBe(true);
    expect(demoStore.appendSellerTrustEvent(tampered).appended).toBe(false);

    const after = await publicProfile("biz_amara");
    expect(after.statistics.completedCount).toBe(
      before.statistics.completedCount + 1,
    );

    const record = await trackRecord(amara);
    expect(
      record.events.find((event) => event.id === "trust_tampered"),
    ).toMatchObject({
      orderReference: null,
      orderTitle: null,
      orderValueKobo: null,
      countedInPublicStats: true,
    });
  });
});
