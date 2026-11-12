import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(tmpdir(), `trustbridge-dispute-${randomUUID()}.json`);

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { paymentProvider } from "@/server/payments";
import {
  DISPUTE_EVIDENCE_DISCLAIMER,
  decideDispute,
  openDispute,
  submitDisputeEvidence,
  takeDisputeCase,
  withdrawDispute,
} from "@/server/disputes";
import { POST as openDisputeRoute } from "@/app/api/orders/[id]/disputes/route";
import { POST as takeDisputeRoute } from "@/app/api/disputes/[id]/take/route";
import { POST as disputeEvidenceRoute } from "@/app/api/disputes/[id]/evidence/route";
import { transition } from "@/domain/orderStateMachine";
import { getOrderPaymentLedger } from "@/server/payments";
import { summarizeLedgerEntries } from "@/server/payments/ledger";
import { demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  auth.getSessionUser.mockReset();
  auth.getSessionUser.mockResolvedValue({
    id: "usr_buyer_chiamaka",
    role: "buyer",
    businessId: "biz_amara",
    realm: "demo",
    createdAt: "2026-11-06T12:00:00.000Z",
  });
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.unstubAllEnvs();
});

async function makeOpenDispute(
  overrides: Partial<Dispute> = {},
): Promise<Dispute> {
  const dispute: Dispute = {
    id: "dis_1003",
    orderId: "ord_1003",
    milestoneId: null,
    raisedBy: "usr_buyer_chiamaka",
    assignedReviewerId: null,
    reasonCategory: "work_not_delivered",
    description: "The seller did not deliver the agreed work.",
    status: "open",
    responseDeadlineAt: "2026-11-13T12:00:00.000Z",
    heldAtOpeningKobo: 6_000_000,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-06T12:00:00.000Z",
    updatedAt: "2026-11-06T12:00:00.000Z",
    resolvedAt: null,
    ...overrides,
  };

  await demoStore.createDispute(dispute);

  return dispute;
}

async function markOrderDisputed(actorId: string): Promise<void> {
  const order = await demoStore.getOrder("ord_1003");

  if (!order) {
    throw new Error("ord_1003 is missing");
  }

  const updated: Order = {
    ...order,
    status: "disputed",
    auditLog: [
      ...(order.auditLog ?? []),
      {
        id: "aud_open_dispute",
        orderId: order.id,
        actorId,
        actorRole: actorId === order.buyerId ? "buyer" : "seller",
        action: "dispute.opened",
        event: "open_dispute",
        description: "Dispute opened for the withdrawal test.",
        milestoneId: null,
        fromStatus: "in_progress",
        toStatus: "disputed",
        createdAt: "2026-11-06T12:00:00.000Z",
      },
    ],
  };

  await demoStore.updateOrder(updated, order.version);
}

describe("dispute money freeze and decision path", () => {
  it("refuses an ordinary release while the order has an open dispute", async () => {
    await makeOpenDispute();

    const result = await paymentProvider.releaseFunds({
      orderId: "ord_1003",
      milestoneId: "ms_1003_2",
      amountKobo: 6_000_000,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_OPEN");
    }
  });

  it("rejects a release decision without a valid dispute reference", async () => {
    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: "dis_missing",
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 6_000_000,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_NOT_FOUND");
    }
  });

  it("rejects a refund decision without a valid dispute reference", async () => {
    const result = await paymentProvider.refundDispute({
      disputeId: "dis_missing",
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 6_000_000,
      reason: "Buyer did not receive the goods.",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_NOT_FOUND");
    }
  });

  it("rejects a decision for a dispute that is not under review", async () => {
    await makeOpenDispute();

    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 6_000_000,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_NOT_UNDER_REVIEW");
    }
  });

  it("rejects a decision from the wrong reviewer", async () => {
    await makeOpenDispute({ status: "under_review", assignedReviewerId: "usr_reviewer_tunde" });

    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 6_000_000,
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_REVIEWER_MISMATCH");
    }
  });

  it("rejects a decision when the amount does not equal the held balance", async () => {
    await makeOpenDispute({ status: "under_review", assignedReviewerId: "usr_reviewer_kemi" });

    const result = await paymentProvider.refundDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 5_000_000,
      reason: "Buyer did not receive the goods.",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_AMOUNT_MISMATCH");
    }
  });

  it("releases through the dispute decision path when the dispute is under review", async () => {
    await makeOpenDispute({ status: "under_review", assignedReviewerId: "usr_reviewer_kemi" });

    const result = await paymentProvider.releaseDisputeFunds({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      amountKobo: 6_000_000,
    });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.duplicate).toBe(false);
      expect(result.payment.type).toBe("milestone_release");
      expect(result.payment.status).toBe("succeeded");
    }

    const ledger = await getOrderPaymentLedger("ord_1003");

    expect(ledger.summary.heldKobo).toBe(0);
    expect(ledger.summary.releasedKobo).toBe(9_500_000);
  });
});

describe("dispute opening", () => {
  it("rejects opening a second dispute while an open dispute exists", async () => {
    await makeOpenDispute();

    const second = await openDispute({
      orderId: "ord_1003",
      actor: { id: "usr_buyer_chiamaka", role: "buyer" },
      reasonCategory: "work_not_delivered",
      description: "The seller did not deliver the agreed work.",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.code).toBe("DISPUTE_ALREADY_OPEN");
    }
  });

  it("treats an under review dispute as open for the next dispute", async () => {
    await makeOpenDispute({ status: "under_review", assignedReviewerId: "usr_reviewer_kemi" });

    const second = await openDispute({
      orderId: "ord_1003",
      actor: { id: "usr_buyer_chiamaka", role: "buyer" },
      reasonCategory: "work_not_delivered",
      description: "The seller did not deliver the agreed work.",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.code).toBe("DISPUTE_ALREADY_OPEN");
    }
  });

  it("rejects an open dispute with an unknown reason category", async () => {
    const result = await openDispute({
      orderId: "ord_1003",
      actor: { id: "usr_buyer_chiamaka", role: "buyer" },
      reasonCategory: "not_a_real_category",
      description: "The seller did not deliver the agreed work.",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("GUARD_FAILED");
      expect(result.guard).toBe("DISPUTE_REASON_REQUIRED");
    }
  });

  it("rejects an open dispute without a written description", async () => {
    const result = await openDispute({
      orderId: "ord_1003",
      actor: { id: "usr_buyer_chiamaka", role: "buyer" },
      reasonCategory: "work_not_delivered",
      description: "   ",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("GUARD_FAILED");
      expect(result.guard).toBe("DISPUTE_DESCRIPTION_REQUIRED");
    }
  });

  it("rejects an open dispute request without a reason category at the route", async () => {
    const response = await openDisputeRoute(
      new Request("http://localhost/api/orders/ord_1003/disputes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ description: "The seller did not deliver." }),
      }),
      { params: Promise.resolve({ id: "ord_1003" }) },
    );

    expect(response.status).toBe(400);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_REASON_REQUIRED");
  });

  it("rejects an open dispute request with an unknown reason category at the route", async () => {
    const response = await openDisputeRoute(
      new Request("http://localhost/api/orders/ord_1003/disputes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reasonCategory: "not_a_real_category",
          description: "The seller did not deliver.",
        }),
      }),
      { params: Promise.resolve({ id: "ord_1003" }) },
    );

    expect(response.status).toBe(400);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_REASON_REQUIRED");
  });

  it("rejects an open dispute request with an empty description at the route", async () => {
    const response = await openDisputeRoute(
      new Request("http://localhost/api/orders/ord_1003/disputes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reasonCategory: "work_not_delivered",
          description: "   ",
        }),
      }),
      { params: Promise.resolve({ id: "ord_1003" }) },
    );

    expect(response.status).toBe(400);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_DESCRIPTION_REQUIRED");
  });
});

describe("dispute limits, actors and withdrawal", () => {
  it("reaches the three dispute limit even when disputes were withdrawn", async () => {
    await makeOpenDispute({ id: "dis_a", status: "withdrawn" });
    await makeOpenDispute({ id: "dis_b", status: "withdrawn" });
    await makeOpenDispute({ id: "dis_c", status: "resolved_buyer" });

    const result = await openDispute({
      orderId: "ord_1003",
      actor: { id: "usr_buyer_chiamaka", role: "buyer" },
      reasonCategory: "work_not_delivered",
      description: "A third dispute attempt.",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_LIMIT_REACHED");
      expect(result.message).toContain("3 of 3");
    }
  });

  it("rejects an unrelated user opening a dispute", async () => {
    const result = await openDispute({
      orderId: "ord_1003",
      actor: { id: "usr_other_buyer", role: "buyer" },
      reasonCategory: "work_not_delivered",
      description: "This is not my order.",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("ACTOR_NOT_PARTY");
    }
  });

  it("rejects a reviewer opening a dispute", async () => {
    const result = await openDispute({
      orderId: "ord_1003",
      actor: { id: "usr_reviewer_kemi", role: "reviewer" },
      reasonCategory: "work_not_delivered",
      description: "A reviewer cannot open a dispute.",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("NOT_ALLOWED_FOR_ROLE");
    }
  });

  it("lets a seller who opened the dispute withdraw it", async () => {
    await markOrderDisputed("usr_seller_amara");
    await makeOpenDispute({ id: "dis_1003", status: "open", raisedBy: "usr_seller_amara" });

    const result = await withdrawDispute({
      disputeId: "dis_1003",
      actorId: "usr_seller_amara",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    expect((await demoStore.getOrder("ord_1003"))?.status).toBe("in_progress");
    expect((await demoStore.getDispute("dis_1003"))?.status).toBe("withdrawn");
    expect((await demoStore.getDispute("dis_1003"))?.outcome).toBe("withdrawn");
  });

  it("rejects a withdrawal by the counterpart", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({ id: "dis_1003", status: "open", raisedBy: "usr_buyer_chiamaka" });

    const result = await withdrawDispute({
      disputeId: "dis_1003",
      actorId: "usr_seller_amara",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("ACTOR_NOT_PARTY");
    }
  });

  it("rejects a withdrawal after the dispute was decided", async () => {
    const order = await demoStore.getOrder("ord_1003");

    if (!order) {
      throw new Error("ord_1003 is missing");
    }

    await demoStore.updateOrder(
      {
      ...order,
      status: "cancelled",
      auditLog: [
        ...(order.auditLog ?? []),
        {
          id: "aud_open_dispute",
          orderId: order.id,
          actorId: "usr_buyer_chiamaka",
          actorRole: "buyer",
          action: "dispute.opened",
          event: "open_dispute",
          description: "Dispute opened.",
          milestoneId: null,
          fromStatus: "in_progress",
          toStatus: "disputed",
          createdAt: "2026-11-06T12:00:00.000Z",
        },
      ],
      },
      order.version,
    );
    await makeOpenDispute({ id: "dis_1003", status: "resolved_buyer" });

    const result = await withdrawDispute({
      disputeId: "dis_1003",
      actorId: "usr_buyer_chiamaka",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("INVALID_TRANSITION");
    }
  });
});

describe("taking a dispute case", () => {
  it("lets a reviewer who is not a party take an open dispute and assigns them", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });

    const result = await takeDisputeCase({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    expect((await demoStore.getDispute("dis_1003"))?.status).toBe("under_review");
    expect((await demoStore.getDispute("dis_1003"))?.assignedReviewerId).toBe(
      "usr_reviewer_kemi",
    );
    expect(
      (await demoStore.getOrder("ord_1003"))?.auditLog?.some(
        (entry) => entry.event === "take_dispute_case",
      ),
    ).toBe(true);
  });

  it("rejects a second reviewer taking a case that is already under review", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });
    await takeDisputeCase({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      now: "2026-11-07T12:00:00.000Z",
    });

    const second = await takeDisputeCase({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_tunde",
      now: "2026-11-07T12:05:00.000Z",
    });

    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.code).toBe("DISPUTE_NOT_OPEN");
    }
  });

  it("rejects a reviewer who is not assigned from deciding the case", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });
    await takeDisputeCase({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      now: "2026-11-07T12:00:00.000Z",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_tunde",
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "Second reviewer decision attempt.",
      now: "2026-11-07T12:05:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_REVIEWER_MISMATCH");
    }
  });

  it("rejects a buyer taking a dispute case at the route", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });

    const response = await takeDisputeRoute(
      new Request("http://localhost/api/disputes/dis_1003/take", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "dis_1003" }) },
    );

    expect(response.status).toBe(403);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("lets a reviewer take a dispute case at the route", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });
    auth.getSessionUser.mockResolvedValue({
      id: "usr_reviewer_kemi",
      role: "reviewer",
      businessId: null,
      realm: "demo",
      createdAt: "2026-11-06T12:00:00.000Z",
    });

    const response = await takeDisputeRoute(
      new Request("http://localhost/api/disputes/dis_1003/take", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "dis_1003" }) },
    );

    expect(response.status).toBe(200);
    expect((await demoStore.getDispute("dis_1003"))?.assignedReviewerId).toBe(
      "usr_reviewer_kemi",
    );
  });
});

describe("responder rule", () => {
  it("rejects a decision before the responder's evidence and before the deadline", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({
      id: "dis_1003",
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "Too early to decide.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_RESPONSE_DEADLINE_PENDING");
      expect(result.message).toContain("response deadline");
    }
  });

  it("does not unlock a decision when the opener submits their own evidence", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({
      id: "dis_1003",
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
    });
    await submitDisputeEvidence({
      disputeId: "dis_1003",
      actor: { id: "usr_buyer_chiamaka", role: "buyer" },
      description: "The opener's own account of events.",
      url: null,
      now: "2026-11-08T10:00:00.000Z",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "Only the opener has said anything.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("DISPUTE_RESPONSE_DEADLINE_PENDING");
    }
  });

  it("allows a decision after the responder submits evidence", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({
      id: "dis_1003",
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
    });
    await submitDisputeEvidence({
      disputeId: "dis_1003",
      actor: { id: "usr_seller_amara", role: "seller" },
      description: "Here is my side of the story.",
      url: null,
      now: "2026-11-08T10:00:00.000Z",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "Both sides have now been heard.",
      now: "2026-11-08T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.dispute.status).toBe("resolved_buyer");
      expect(result.dispute.outcome).toBe("buyer_upheld");
      expect(result.order.status).toBe("cancelled");
    }
  });

  it("allows a decision after the seven day deadline with an injected clock", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({
      id: "dis_1003",
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
      responseDeadlineAt: "2026-11-13T12:00:00.000Z",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      action: "release",
      amountKobo: 6_000_000,
      explanation: "The responder never replied within seven days.",
      now: "2026-11-14T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.dispute.status).toBe("resolved_seller");
      expect(result.dispute.outcome).toBe("seller_upheld");
      expect(result.order.status).toBe("completed");
    }
  });
});

function evidenceRequest(description: string, url: string | null = null): Request {
  return new Request("http://localhost/api/disputes/dis_1003/evidence", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ description, url }),
  });
}

function evidenceContext(): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id: "dis_1003" }) };
}

describe("dispute evidence route", () => {
  it("lets the buyer who opened the dispute submit evidence and returns the disclaimer", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });

    const response = await disputeEvidenceRoute(
      evidenceRequest("The seller never delivered the work."),
      evidenceContext(),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      dispute: { evidence: Array<{ submittedBy: string }> };
      disclaimer: string;
    };
    expect(body.dispute.evidence).toHaveLength(1);
    expect(body.dispute.evidence[0]?.submittedBy).toBe("usr_buyer_chiamaka");
    expect(body.disclaimer).toBe(DISPUTE_EVIDENCE_DISCLAIMER);
    expect(DISPUTE_EVIDENCE_DISCLAIMER).toBe(
      "Evidence is a claim by the person who submitted it, not proof.",
    );
  });

  it("lets the other party submit evidence and keeps evidence append-only", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });
    await disputeEvidenceRoute(
      evidenceRequest("The buyer's account."),
      evidenceContext(),
    );

    auth.getSessionUser.mockResolvedValue({
      id: "usr_seller_amara",
      role: "seller",
      businessId: "biz_amara",
      realm: "demo",
      createdAt: "2026-11-06T12:00:00.000Z",
    });

    const response = await disputeEvidenceRoute(
      evidenceRequest("The seller's account."),
      evidenceContext(),
    );

    expect(response.status).toBe(200);
    const evidence = (await demoStore.getDispute("dis_1003"))?.evidence ?? [];
    expect(evidence).toHaveLength(2);
    expect(evidence[0]?.submittedBy).toBe("usr_buyer_chiamaka");
    expect(evidence[1]?.submittedBy).toBe("usr_seller_amara");
    expect(evidence[0]?.description).toBe("The buyer's account.");
    expect(evidence[1]?.description).toBe("The seller's account.");
  });

  it("rejects a reviewer submitting evidence", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });
    auth.getSessionUser.mockResolvedValue({
      id: "usr_reviewer_kemi",
      role: "reviewer",
      businessId: null,
      realm: "demo",
      createdAt: "2026-11-06T12:00:00.000Z",
    });

    const response = await disputeEvidenceRoute(
      evidenceRequest("A reviewer's view."),
      evidenceContext(),
    );

    expect(response.status).toBe(403);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("NOT_ALLOWED_FOR_ROLE");
  });

  it("rejects an unrelated user with ACTOR_NOT_PARTY", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });
    auth.getSessionUser.mockResolvedValue({
      id: "usr_other_buyer",
      role: "buyer",
      businessId: null,
      realm: "demo",
      createdAt: "2026-11-06T12:00:00.000Z",
    });

    const response = await disputeEvidenceRoute(
      evidenceRequest("Not my order."),
      evidenceContext(),
    );

    expect(response.status).toBe(403);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("ACTOR_NOT_PARTY");
  });

  it("accepts a one character description and rejects an empty one", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });

    const oneChar = await disputeEvidenceRoute(
      evidenceRequest("x"),
      evidenceContext(),
    );
    expect(oneChar.status).toBe(200);

    const empty = await disputeEvidenceRoute(
      evidenceRequest("   "),
      evidenceContext(),
    );
    expect(empty.status).toBe(400);
    const body = (await empty.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_DESCRIPTION_REQUIRED");
  });

  it("rejects a description longer than 2000 characters", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "open" });

    const response = await disputeEvidenceRoute(
      evidenceRequest("x".repeat(2001)),
      evidenceContext(),
    );

    expect(response.status).toBe(400);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("DISPUTE_DESCRIPTION_TOO_LONG");
  });

  it("rejects evidence on a resolved dispute with a clear message", async () => {
    await makeOpenDispute({ id: "dis_1003", status: "resolved_buyer" });

    const response = await disputeEvidenceRoute(
      evidenceRequest("Too late."),
      evidenceContext(),
    );

    expect(response.status).toBe(409);
    const body = (await response.json()) as { code: string; error: string };
    expect(body.code).toBe("DISPUTE_CLOSED");
    expect(body.error).toContain("already resolved");
  });
});

describe("dispute outcomes", () => {
  it("stores seller_upheld when the reviewer releases to the seller", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({
      id: "dis_1003",
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      action: "release",
      amountKobo: 6_000_000,
      explanation: "The seller delivered the agreed work.",
      now: "2026-11-14T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    const stored = await demoStore.getDispute("dis_1003");
    expect(stored?.outcome).toBe("seller_upheld");
    expect(stored?.status).toBe("resolved_seller");
    expect(stored?.decision?.outcome).toBe("seller_upheld");
  });

  it("stores buyer_upheld when the reviewer refunds the buyer", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({
      id: "dis_1003",
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      action: "refund",
      amountKobo: 6_000_000,
      explanation: "The seller did not deliver the agreed work.",
      now: "2026-11-14T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    const stored = await demoStore.getDispute("dis_1003");
    expect(stored?.outcome).toBe("buyer_upheld");
    expect(stored?.status).toBe("resolved_buyer");
    expect(stored?.decision?.outcome).toBe("buyer_upheld");
  });

  it("stores split when the reviewer splits the held money", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({
      id: "dis_1003",
      status: "under_review",
      assignedReviewerId: "usr_reviewer_kemi",
    });

    const result = await decideDispute({
      disputeId: "dis_1003",
      reviewerId: "usr_reviewer_kemi",
      action: "split",
      amountKobo: 6_000_000,
      releaseKobo: 3_000_000,
      refundKobo: 3_000_000,
      explanation: "Both sides share responsibility.",
      now: "2026-11-14T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    const stored = await demoStore.getDispute("dis_1003");
    expect(stored?.outcome).toBe("split");
    expect(stored?.status).toBe("resolved_split");
    expect(stored?.decision?.outcome).toBe("split");
    expect(stored?.decision?.releaseKobo).toBe(3_000_000);
    expect(stored?.decision?.refundKobo).toBe(3_000_000);
  });

  it("stores withdrawn when the opener withdraws the dispute", async () => {
    await markOrderDisputed("usr_buyer_chiamaka");
    await makeOpenDispute({ id: "dis_1003", status: "open" });

    const result = await withdrawDispute({
      disputeId: "dis_1003",
      actorId: "usr_buyer_chiamaka",
      now: "2026-11-07T12:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    const stored = await demoStore.getDispute("dis_1003");
    expect(stored?.outcome).toBe("withdrawn");
    expect(stored?.status).toBe("withdrawn");
    expect(stored?.decision?.outcome).toBe("withdrawn");
  });
});

describe("seeded disputes", () => {
  it("keeps every seeded dispute's ledger balanced and non-negative", async () => {
    const disputes = await demoStore.getDisputes();

    expect(disputes.length).toBeGreaterThanOrEqual(2);

    for (const dispute of disputes) {
      const entries = (await demoStore.getLedgerEntries()).filter(
        (entry) => entry.orderId === dispute.orderId,
      );
      const summary = summarizeLedgerEntries(entries);

      expect(
        summary.fundedKobo - summary.releasedKobo - summary.refundedKobo,
      ).toBe(summary.heldKobo);
      expect(summary.heldKobo).toBeGreaterThanOrEqual(0);

      const heldAtOpening = summarizeLedgerEntries(
        entries.filter((entry) => entry.createdAt < dispute.createdAt),
      ).heldKobo;

      expect(heldAtOpening).toBe(dispute.heldAtOpeningKobo);
    }
  });

  it("keeps the ord_1006 seed order, milestones and dispute consistent", async () => {
    const order = await demoStore.getOrder("ord_1006");
    const dispute = (await demoStore.getDisputes()).find(
      (item) => item.orderId === "ord_1006",
    );
    const ledger = await getOrderPaymentLedger("ord_1006");

    expect(order?.status).toBe("cancelled");
    expect(
      order?.agreement?.milestones.map((milestone) => milestone.status),
    ).toEqual(["approved", "closed_by_dispute"]);
    expect(dispute?.status).toBe("resolved_buyer");
    expect(dispute?.outcome).toBe("buyer_upheld");
    expect(dispute?.heldAtOpeningKobo).toBe(4_500_000);
    expect(ledger.summary).toEqual({
      fundedKobo: 7_500_000,
      releasedKobo: 3_000_000,
      refundedKobo: 4_500_000,
      heldKobo: 0,
    });
  });
});

describe("approval and dispute races", () => {
  it("lets the approval finish first and freezes only the remaining held amount", async () => {
    await demoStore.createOrder({
      id: "ord_race",
      reference: "TB-RACE-2001",
      buyerId: "usr_buyer_chiamaka",
      sellerId: "usr_seller_amara",
      businessId: "biz_amara",
      title: "Race order",
      description: "Approval and dispute race.",
      quantity: 1,
      totalAmountKobo: 6_000_000,
      currency: "NGN",
      status: "in_progress",
      realm: "demo",
      version: 1,
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
      agreement: {
        id: "agr_race",
        orderId: "ord_race",
        acceptanceCriteria: "Criteria for the race order.",
        cancellationTerms: "Cancel before funding.",
        refundTerms: "Unapproved milestones are refunded.",
        deliveryDeadline: "2026-12-31T23:59:59.999Z",
        createdBySellerAt: "2026-10-01T00:00:00.000Z",
        acceptedByBuyerAt: "2026-10-02T00:00:00.000Z",
        milestones: [
          {
            id: "ms_race_a",
            agreementId: "agr_race",
            orderId: "ord_race",
            position: 1,
            title: "Milestone A",
            description: "First milestone.",
            amountKobo: 2_000_000,
            dueDate: "2026-11-10T00:00:00.000Z",
            status: "approved",
            submittedAt: "2026-11-01T10:00:00.000Z",
            approvedAt: "2026-11-02T10:00:00.000Z",
          },
          {
            id: "ms_race_b",
            agreementId: "agr_race",
            orderId: "ord_race",
            position: 2,
            title: "Milestone B",
            description: "Second milestone.",
            amountKobo: 2_000_000,
            dueDate: "2026-11-15T00:00:00.000Z",
            status: "submitted",
            submittedAt: "2026-11-05T10:00:00.000Z",
            approvedAt: null,
          },
          {
            id: "ms_race_c",
            agreementId: "agr_race",
            orderId: "ord_race",
            position: 3,
            title: "Milestone C",
            description: "Third milestone.",
            amountKobo: 2_000_000,
            dueDate: "2026-11-20T00:00:00.000Z",
            status: "pending",
            submittedAt: null,
            approvedAt: null,
          },
        ],
      },
    });

    await demoStore.createPayment({
      id: "pay_race_funding",
      orderId: "ord_race",
      milestoneId: null,
      type: "funding",
      amountKobo: 6_000_000,
      currency: "NGN",
      status: "succeeded",
      reference: "pay_race_funding",
      eventId: "evt_race_funding",
      simulated: true,
      createdAt: "2026-11-01T00:00:00.000Z",
    });
    await demoStore.appendLedgerEntry({
      id: "led_race_funding",
      paymentReference: "pay_race_funding",
      orderId: "ord_race",
      milestoneId: null,
      type: "funded",
      amountKobo: 6_000_000,
      idempotencyKey: "funding:pay_race_funding",
      createdAt: "2026-11-01T00:00:00.000Z",
    });
    await demoStore.appendLedgerEntry({
      id: "led_race_ms_a",
      paymentReference: "pay_race_ms_a",
      orderId: "ord_race",
      milestoneId: "ms_race_a",
      type: "released",
      amountKobo: 2_000_000,
      idempotencyKey: "release:ord_race:ms_race_a",
      createdAt: "2026-11-02T10:00:00.000Z",
    });

    const order = await demoStore.getOrder("ord_race");

    if (!order) {
      throw new Error("ord_race is missing");
    }

    const approved = transition(
      order,
      { type: "approve_milestone", milestoneId: "ms_race_b" },
      { id: "usr_buyer_chiamaka", role: "buyer" },
      "2026-11-06T10:00:00.000Z",
    );

    if (!approved.ok) {
      throw new Error(approved.error.message);
    }

    await demoStore.updateOrder(approved.order, order.version);

    const release = await paymentProvider.releaseFunds({
      orderId: "ord_race",
      milestoneId: "ms_race_b",
      amountKobo: 2_000_000,
    });

    expect(release.ok).toBe(true);

    const opened = await openDispute({
      orderId: "ord_race",
      actor: { id: "usr_buyer_chiamaka", role: "buyer" },
      reasonCategory: "work_not_delivered",
      description: "The remaining work was not delivered.",
      now: "2026-11-06T12:00:00.000Z",
    });

    expect(opened.ok).toBe(true);

    const ledger = await getOrderPaymentLedger("ord_race");
    expect(ledger.summary.releasedKobo).toBe(4_000_000);
    expect(ledger.summary.heldKobo).toBe(2_000_000);

    if (opened.ok) {
      expect(opened.dispute.heldAtOpeningKobo).toBe(2_000_000);
      expect(ledger.summary.heldKobo).toBe(opened.dispute.heldAtOpeningKobo);
    }
  });

  it("refuses the release when the dispute arrives first", async () => {
    await makeOpenDispute();

    const releasedBefore = (await getOrderPaymentLedger("ord_1003")).summary.releasedKobo;

    const release = await paymentProvider.releaseFunds({
      orderId: "ord_1003",
      milestoneId: "ms_1003_2",
      amountKobo: 6_000_000,
    });

    expect(release.ok).toBe(false);
    if (!release.ok) {
      expect(release.code).toBe("DISPUTE_OPEN");
    }

    const ledger = await getOrderPaymentLedger("ord_1003");
    expect(ledger.summary.releasedKobo).toBe(releasedBefore);
    expect(ledger.summary.heldKobo).toBe(6_000_000);
  });
});
