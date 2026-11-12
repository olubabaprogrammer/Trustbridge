import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dispute, Order, PaymentRecord, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-stage1-rollback-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as orderAction } from "@/app/api/orders/[id]/actions/route";
import { POST as openDisputeRoute } from "@/app/api/orders/[id]/disputes/route";
import { POST as takeDisputeRoute } from "@/app/api/disputes/[id]/take/route";
import { POST as withdrawDisputeRoute } from "@/app/api/disputes/[id]/withdraw/route";
import { paymentProvider } from "@/server/payments";
import { createSimulatedFundingEvent } from "@/server/payments/simulatedProvider";
import { closeAllDemoStores, demoStore } from "@/server/store";

const TEST_SECRET = "test-payment-webhook-secret";
const ORDER_ID = "ord_1003";
const MILESTONE_ID = "ms_1003_2";

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

const david: User = {
  ...buyer,
  id: "usr_buyer_david",
  fullName: "David Adeyemi",
  email: "david.adeyemi@example.com",
};

const reviewer: User = {
  id: "usr_reviewer_kemi",
  fullName: "Kemi Olawale",
  email: "kemi@trustbridge.example",
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-01T08:00:00.000Z",
};

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

function actionRequest(orderId: string, body: unknown): Request {
  return new Request(`http://localhost/api/orders/${orderId}/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function failTransactionMethod(
  method: "updateOrder" | "appendSellerTrustEvent" | "appendLedgerEntry",
) {
  const originalTransaction = demoStore.transaction.bind(demoStore);

  return vi
    .spyOn(demoStore, "transaction")
    .mockImplementation(async (work) =>
      originalTransaction(async (tx) =>
        work({
          ...tx,
          [method]: async () => {
            throw new Error(`Simulated ${method} failure.`);
          },
        } as typeof tx),
      ),
    );
}

function failSucceededPaymentUpdate() {
  const originalTransaction = demoStore.transaction.bind(demoStore);

  return vi
    .spyOn(demoStore, "transaction")
    .mockImplementation(async (work) =>
      originalTransaction(async (tx) => {
        const originalUpdatePayment = tx.updatePayment.bind(tx);

        return work({
          ...tx,
          updatePayment: async (payment: PaymentRecord) => {
            if (payment.status === "succeeded") {
              throw new Error("Simulated succeeded payment update failure.");
            }

            return originalUpdatePayment(payment);
          },
        } as typeof tx);
      }),
    );
}

async function fundWithReference(order: Order, reference: string) {
  await demoStore.createPayment({
    id: reference,
    orderId: order.id,
    milestoneId: null,
    type: "funding",
    amountKobo: order.totalAmountKobo,
    currency: "NGN",
    status: "succeeded",
    reference,
    eventId: `evt_${reference}`,
    simulated: true,
    createdAt: "2026-11-01T08:00:00.000Z",
  });
  await demoStore.appendLedgerEntry({
    id: `led_${reference}`,
    paymentReference: reference,
    orderId: order.id,
    milestoneId: null,
    type: "funded",
    amountKobo: order.totalAmountKobo,
    idempotencyKey: `funding:${reference}`,
    createdAt: "2026-11-01T08:00:00.000Z",
  });
}

async function refundableDispute(order: Order): Promise<string> {
  await demoStore.createDispute({
    id: "dis_refund_event",
    orderId: order.id,
    milestoneId: null,
    raisedBy: buyer.id,
    assignedReviewerId: reviewer.id,
    reasonCategory: "work_not_delivered",
    description: "The work was not delivered.",
    status: "under_review",
    responseDeadlineAt: "2026-11-20T12:00:00.000Z",
    heldAtOpeningKobo: order.totalAmountKobo,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-08T08:00:00.000Z",
    updatedAt: "2026-11-08T08:00:00.000Z",
    resolvedAt: null,
  });

  return "dis_refund_event";
}

async function setMilestonePending() {
  const order = await demoStore.getOrder(ORDER_ID);

  if (!order?.agreement) {
    throw new Error("Expected the seeded order.");
  }

  const updated: Order = {
    ...order,
    agreement: {
      ...order.agreement,
      milestones: order.agreement.milestones.map((milestone) =>
        milestone.id === MILESTONE_ID
          ? {
              ...milestone,
              status: "pending",
              submittedAt: null,
              approvedAt: null,
            }
          : milestone,
      ),
    },
  };

  await demoStore.updateOrder(updated, order.version);
}

async function awaitingDeliveryOrder(): Promise<Order> {
  const seed = await demoStore.getOrder("ord_1004");

  if (!seed?.agreement) {
    throw new Error("Expected the seeded order.");
  }

  return {
    ...seed,
    id: "ord_completion_rollback",
    reference: "TB-STAGE1-COMPLETION",
    buyerId: buyer.id,
    sellerId: seller.id,
    businessId: "biz_amara",
    totalAmountKobo: 100_000,
    status: "awaiting_delivery",
    realm: "demo",
    version: 1,
    auditLog: [
      {
        id: "aud_completion_rollback_marked",
        orderId: "ord_completion_rollback",
        actorId: seller.id,
        actorRole: "seller",
        action: "delivery.marked",
        event: "mark_delivered",
        description: "Seller marked the order as delivered.",
        milestoneId: null,
        fromStatus: "in_progress",
        toStatus: "awaiting_delivery",
        createdAt: "2026-10-27T09:00:00.000Z",
      },
    ],
    agreement: {
      ...seed.agreement,
      id: "agr_completion_rollback",
      orderId: "ord_completion_rollback",
      milestones: [
        {
          ...seed.agreement.milestones[0],
          id: "ms_completion_rollback",
          agreementId: "agr_completion_rollback",
          orderId: "ord_completion_rollback",
          position: 1,
          title: "Final handover",
          amountKobo: 100_000,
          status: "approved",
          submittedAt: "2026-11-01T09:00:00.000Z",
          approvedAt: "2026-11-02T09:00:00.000Z",
        },
      ],
    },
  };
}

async function fundOrder(order: Order): Promise<void> {
  const reference = "pay_completion_rollback_funding";
  const payment: PaymentRecord = {
    id: reference,
    orderId: order.id,
    milestoneId: null,
    type: "funding",
    amountKobo: order.totalAmountKobo,
    currency: "NGN",
    status: "succeeded",
    reference,
    eventId: "evt_completion_rollback_funding",
    simulated: true,
    createdAt: "2026-11-01T08:00:00.000Z",
  };

  await demoStore.createPayment(payment);
  await demoStore.appendLedgerEntry({
    id: "led_completion_rollback_funding",
    paymentReference: reference,
    orderId: order.id,
    milestoneId: null,
    type: "funded",
    amountKobo: order.totalAmountKobo,
    idempotencyKey: `funding:${reference}`,
    createdAt: payment.createdAt,
  });
}

beforeEach(async () => {
  vi.stubEnv("PAYMENT_WEBHOOK_SECRET", TEST_SECRET);
  auth.getSessionUser.mockReset();
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await closeAllDemoStores();
});

describe("Stage 1 transaction rollbacks", () => {
  it("milestone evidence rolls back when the order update fails", async () => {
    await setMilestonePending();
    auth.getSessionUser.mockResolvedValue(seller);
    failTransactionMethod("updateOrder");

    const response = await orderAction(
      actionRequest(ORDER_ID, {
        type: "submit_milestone",
        milestoneId: MILESTONE_ID,
        evidence: { note: "This evidence must roll back." },
      }),
      context(ORDER_ID),
    );

    expect(response.status).toBe(500);
    expect(await demoStore.getEvidenceByMilestoneId(MILESTONE_ID)).toHaveLength(
      0,
    );
    expect(
      (await demoStore.getOrder(ORDER_ID))?.agreement?.milestones.find(
        (milestone) => milestone.id === MILESTONE_ID,
      )?.status,
    ).toBe("pending");
  });

  it("completion rolls back the entire order and remaining release when its trust event is rejected", async () => {
    const order = await awaitingDeliveryOrder();
    await demoStore.createOrder(order);
    await fundOrder(order);
    auth.getSessionUser.mockResolvedValue(buyer);
    failTransactionMethod("appendSellerTrustEvent");

    const response = await orderAction(
      actionRequest(order.id, { type: "confirm_delivery" }),
      context(order.id),
    );

    expect(response.status).toBe(500);
    expect((await demoStore.getOrder(order.id))?.status).toBe(
      "awaiting_delivery",
    );
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) => entry.orderId === order.id && entry.type === "released",
      ),
    ).toHaveLength(0);
    expect(
      (await demoStore.getSellerTrustEvents()).filter(
        (event) => event.orderId === order.id,
      ),
    ).toHaveLength(0);
  });

  it("approval saves nothing when its release is rejected", async () => {
    const order = await demoStore.getOrder(ORDER_ID);

    if (!order?.agreement) {
      throw new Error("Expected the seeded order.");
    }

    const submitted = order.agreement.milestones.map((milestone) =>
      milestone.id === MILESTONE_ID
        ? {
            ...milestone,
            status: "submitted" as const,
            submittedAt: "2026-11-01T09:00:00.000Z",
            approvedAt: null,
            amountKobo: 6_000_001,
          }
        : milestone,
    );

    await demoStore.updateOrder(
      {
        ...order,
        agreement: { ...order.agreement, milestones: submitted },
      },
      order.version,
    );
    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await orderAction(
      actionRequest(ORDER_ID, {
        type: "approve_milestone",
        milestoneId: MILESTONE_ID,
      }),
      context(ORDER_ID),
    );
    const body = (await response.json()) as { code?: string };

    expect(response.status).toBe(409);
    expect(body.code).toBe("RELEASE_EXCEEDS_HELD");
    expect(
      (await demoStore.getOrder(ORDER_ID))?.agreement?.milestones.find(
        (milestone) => milestone.id === MILESTONE_ID,
      )?.status,
    ).toBe("submitted");
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) =>
          entry.orderId === ORDER_ID &&
          entry.milestoneId === MILESTONE_ID &&
          entry.type === "released",
      ),
    ).toHaveLength(0);
  });

  it("cancellation rolls back when its trust event is rejected", async () => {
    auth.getSessionUser.mockResolvedValue(david);
    failTransactionMethod("appendSellerTrustEvent");

    const response = await orderAction(
      actionRequest("ord_1002", { type: "cancel_order" }),
      context("ord_1002"),
    );

    expect(response.status).toBe(500);
    expect((await demoStore.getOrder("ord_1002"))?.status).toBe(
      "awaiting_funding",
    );
    expect(
      (await demoStore.getSellerTrustEvents()).filter(
        (event) => event.orderId === "ord_1002",
      ),
    ).toHaveLength(0);
  });

  it("agreement decline rolls back when its trust event is rejected", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    failTransactionMethod("appendSellerTrustEvent");

    const response = await orderAction(
      actionRequest("ord_1001", { type: "decline_agreement" }),
      context("ord_1001"),
    );

    expect(response.status).toBe(500);
    expect((await demoStore.getOrder("ord_1001"))?.status).toBe(
      "awaiting_acceptance",
    );
    expect(
      (await demoStore.getSellerTrustEvents()).filter(
        (event) => event.orderId === "ord_1001",
      ),
    ).toHaveLength(0);
  });

  it("opening a dispute rolls back the dispute row when the order change fails", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    failTransactionMethod("updateOrder");

    const response = await openDisputeRoute(
      new Request(`http://localhost/api/orders/${ORDER_ID}/disputes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonCategory: "work_not_delivered",
          description: "The work was not delivered.",
        }),
      }),
      context(ORDER_ID),
    );

    expect(response.status).toBe(400);
    expect(await demoStore.getDisputesByOrderId(ORDER_ID)).toHaveLength(0);
    expect((await demoStore.getOrder(ORDER_ID))?.status).toBe("in_progress");
  });

  it("rechecks the open-dispute guard inside the transaction and writes nothing", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    const originalTransaction = demoStore.transaction.bind(demoStore);
    let injected = false;

    vi.spyOn(demoStore, "transaction").mockImplementation(async (work) => {
      if (!injected) {
        injected = true;
        const raceDispute: Dispute = {
          id: "dis_race_open",
          orderId: ORDER_ID,
          milestoneId: null,
          raisedBy: buyer.id,
          assignedReviewerId: null,
          reasonCategory: "work_not_delivered",
          description: "A competing dispute won the race.",
          status: "open",
          responseDeadlineAt: "2026-11-20T12:00:00.000Z",
          heldAtOpeningKobo: 0,
          evidence: [],
          decision: null,
          outcome: null,
          version: 1,
          createdAt: "2026-11-08T12:00:00.000Z",
          updatedAt: "2026-11-08T12:00:00.000Z",
          resolvedAt: null,
        };

        await demoStore.createDispute(raceDispute);
      }

      return originalTransaction(work);
    });

    const response = await openDisputeRoute(
      new Request(`http://localhost/api/orders/${ORDER_ID}/disputes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonCategory: "work_not_delivered",
          description: "The work was not delivered.",
        }),
      }),
      context(ORDER_ID),
    );

    expect(response.status).toBe(400);
    expect(((await response.json()) as { code: string }).code).toBe(
      "DISPUTE_ALREADY_OPEN",
    );
    expect(await demoStore.getDisputesByOrderId(ORDER_ID)).toEqual([
      expect.objectContaining({ id: "dis_race_open" }),
    ]);
    expect((await demoStore.getOrder(ORDER_ID))?.status).toBe("in_progress");
    expect(
      (await demoStore.getOrder(ORDER_ID))?.auditLog?.some(
        (entry) => entry.event === "open_dispute",
      ),
    ).toBe(false);
  });

  it("rechecks the dispute limit inside the transaction and writes nothing", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    const originalTransaction = demoStore.transaction.bind(demoStore);
    let injected = false;

    vi.spyOn(demoStore, "transaction").mockImplementation(async (work) => {
      if (!injected) {
        injected = true;

        for (const [index, status] of (
          ["resolved_buyer", "resolved_seller", "withdrawn"] as const
        ).entries()) {
          await demoStore.createDispute({
            id: `dis_limit_${index + 1}`,
            orderId: ORDER_ID,
            milestoneId: null,
            raisedBy: buyer.id,
            assignedReviewerId: null,
            reasonCategory: "work_not_delivered",
            description: "An earlier dispute.",
            status,
            responseDeadlineAt: "2026-11-20T12:00:00.000Z",
            heldAtOpeningKobo: 0,
            evidence: [],
            decision: null,
            outcome:
              status === "withdrawn"
                ? "withdrawn"
                : status === "resolved_buyer"
                  ? "buyer_upheld"
                  : "seller_upheld",
            version: 1,
            createdAt: "2026-11-08T12:00:00.000Z",
            updatedAt: "2026-11-08T12:00:00.000Z",
            resolvedAt: "2026-11-09T12:00:00.000Z",
          });
        }
      }

      return originalTransaction(work);
    });

    const response = await openDisputeRoute(
      new Request(`http://localhost/api/orders/${ORDER_ID}/disputes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonCategory: "work_not_delivered",
          description: "The work was not delivered.",
        }),
      }),
      context(ORDER_ID),
    );

    expect(response.status).toBe(400);
    expect(((await response.json()) as { code: string }).code).toBe(
      "DISPUTE_LIMIT_REACHED",
    );
    expect(await demoStore.getDisputesByOrderId(ORDER_ID)).toHaveLength(3);
    expect((await demoStore.getOrder(ORDER_ID))?.status).toBe("in_progress");
    expect(
      (await demoStore.getOrder(ORDER_ID))?.auditLog?.some(
        (entry) => entry.event === "open_dispute",
      ),
    ).toBe(false);
  });

  it("taking a dispute rolls back when its order audit entry cannot be saved", async () => {
    auth.getSessionUser.mockResolvedValue(reviewer);
    failTransactionMethod("updateOrder");

    const response = await takeDisputeRoute(
      new Request("http://localhost/api/disputes/dis_1005/take", {
        method: "POST",
      }),
      context("dis_1005"),
    );

    expect(response.status).toBe(409);
    expect((await demoStore.getDispute("dis_1005"))?.status).toBe("open");
    expect(
      (await demoStore.getDispute("dis_1005"))?.assignedReviewerId,
    ).toBeNull();
    expect(
      (await demoStore.getOrder("ord_1005"))?.auditLog?.some(
        (entry) => entry.event === "take_dispute_case",
      ),
    ).toBe(false);
  });

  it("withdrawal rolls back when its trust event is rejected", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    failTransactionMethod("appendSellerTrustEvent");

    const response = await withdrawDisputeRoute(
      new Request("http://localhost/api/disputes/dis_1005/withdraw", {
        method: "POST",
      }),
      context("dis_1005"),
    );

    expect(response.status).toBe(400);
    expect((await demoStore.getDispute("dis_1005"))?.status).toBe("open");
    expect((await demoStore.getDispute("dis_1005"))?.decision).toBeNull();
    expect((await demoStore.getOrder("ord_1005"))?.status).toBe("disputed");
    expect(
      (await demoStore.getSellerTrustEvents()).filter(
        (event) => event.kind === "dispute" && event.disputeId === "dis_1005",
      ),
    ).toHaveLength(0);
  });

  it("funding rolls back when the funded ledger entry cannot be written", async () => {
    const payment = await paymentProvider.createFundingPayment({
      orderId: "ord_1002",
      amountKobo: 12_000_000,
      currency: "NGN",
    });
    const { rawBody, signature } = createSimulatedFundingEvent(
      payment,
      "succeeded",
    );
    const originalTransaction = demoStore.transaction.bind(demoStore);

    vi.spyOn(demoStore, "transaction").mockImplementation(async (work) =>
      originalTransaction(async (tx) =>
        work({
          ...tx,
          appendLedgerEntry: async () => {
            throw new Error("Simulated ledger failure.");
          },
        } as typeof tx),
      ),
    );

    await expect(
      paymentProvider.receiveEvent({ rawBody, signature }),
    ).rejects.toThrow("Simulated ledger failure");

    expect(
      (await demoStore.getPaymentByReference(payment.reference))?.status,
    ).toBe("pending");
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) => entry.paymentReference === payment.reference,
      ),
    ).toHaveLength(0);
    expect((await demoStore.getOrder("ord_1002"))?.status).toBe(
      "awaiting_funding",
    );
  });

  it("release rolls back the ledger entry when the payment update fails", async () => {
    const order = await awaitingDeliveryOrder();
    await demoStore.createOrder(order);
    await fundWithReference(order, "pay_release_event_funding");
    failSucceededPaymentUpdate();

    await expect(
      paymentProvider.releaseFunds({
        orderId: order.id,
        milestoneId: "ms_completion_rollback",
        amountKobo: 100_000,
        reference: "pay_release_event_payment",
        idempotencyKey: "release:event:payment",
      }),
    ).rejects.toThrow("Simulated succeeded payment update failure");

    expect(
      await demoStore.getPaymentByReference("pay_release_event_payment"),
    ).toBeNull();
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) =>
          entry.paymentReference === "pay_release_event_payment" &&
          entry.type === "released",
      ),
    ).toHaveLength(0);
  });

  it("release rolls back the payment status when the ledger entry fails", async () => {
    const order = await awaitingDeliveryOrder();
    await demoStore.createOrder(order);
    await fundWithReference(order, "pay_release_event_funding");
    failTransactionMethod("appendLedgerEntry");

    await expect(
      paymentProvider.releaseFunds({
        orderId: order.id,
        milestoneId: "ms_completion_rollback",
        amountKobo: 100_000,
        reference: "pay_release_event_ledger",
        idempotencyKey: "release:event:ledger",
      }),
    ).rejects.toThrow("Simulated appendLedgerEntry failure");

    expect(
      await demoStore.getPaymentByReference("pay_release_event_ledger"),
    ).toBeNull();
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) =>
          entry.paymentReference === "pay_release_event_ledger" &&
          entry.type === "released",
      ),
    ).toHaveLength(0);
  });

  it("refund rolls back the ledger entry when the payment update fails", async () => {
    const order = await awaitingDeliveryOrder();
    await demoStore.createOrder(order);
    await fundWithReference(order, "pay_refund_event_funding");
    const disputeId = await refundableDispute(order);
    failSucceededPaymentUpdate();

    await expect(
      paymentProvider.refundDispute({
        disputeId,
        reviewerId: reviewer.id,
        amountKobo: 100_000,
        reason: "Refund the held balance.",
        reference: "pay_refund_event_payment",
        idempotencyKey: "dispute:refund:event:payment",
      }),
    ).rejects.toThrow("Simulated succeeded payment update failure");

    expect(
      await demoStore.getPaymentByReference("pay_refund_event_payment"),
    ).toBeNull();
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) =>
          entry.paymentReference === "pay_refund_event_payment" &&
          entry.type === "refunded",
      ),
    ).toHaveLength(0);
  });

  it("refund rolls back the payment status when the ledger entry fails", async () => {
    const order = await awaitingDeliveryOrder();
    await demoStore.createOrder(order);
    await fundWithReference(order, "pay_refund_event_funding");
    const disputeId = await refundableDispute(order);
    failTransactionMethod("appendLedgerEntry");

    await expect(
      paymentProvider.refundDispute({
        disputeId,
        reviewerId: reviewer.id,
        amountKobo: 100_000,
        reason: "Refund the held balance.",
        reference: "pay_refund_event_ledger",
        idempotencyKey: "dispute:refund:event:ledger",
      }),
    ).rejects.toThrow("Simulated appendLedgerEntry failure");

    expect(
      await demoStore.getPaymentByReference("pay_refund_event_ledger"),
    ).toBeNull();
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) =>
          entry.paymentReference === "pay_refund_event_ledger" &&
          entry.type === "refunded",
      ),
    ).toHaveLength(0);
  });

  it("the funding ledger rolls back when the payment update fails", async () => {
    const payment = await paymentProvider.createFundingPayment({
      orderId: "ord_1002",
      amountKobo: 12_000_000,
      currency: "NGN",
    });
    const { rawBody, signature } = createSimulatedFundingEvent(
      payment,
      "succeeded",
    );
    const originalTransaction = demoStore.transaction.bind(demoStore);

    vi.spyOn(demoStore, "transaction").mockImplementation(async (work) =>
      originalTransaction(async (tx) =>
        work({
          ...tx,
          updatePayment: async () => {
            throw new Error("Simulated payment update failure.");
          },
        } as typeof tx),
      ),
    );

    await expect(
      paymentProvider.receiveEvent({ rawBody, signature }),
    ).rejects.toThrow("Simulated payment update failure");

    expect(
      (await demoStore.getPaymentByReference(payment.reference))?.status,
    ).toBe("pending");
    expect(
      (await demoStore.getLedgerEntries()).filter(
        (entry) => entry.paymentReference === payment.reference,
      ),
    ).toHaveLength(0);
    expect((await demoStore.getOrder("ord_1002"))?.status).toBe(
      "awaiting_funding",
    );
  });
});
