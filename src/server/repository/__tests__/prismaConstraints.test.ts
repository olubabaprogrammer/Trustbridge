import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildCompletionEvent } from "@/server/sellerTrust";
import type { Dispute, Order, PaymentRecord } from "@/types";
import type { Repository } from "../types";
import { openReadOnlyDatabase } from "../prisma/schema";
import {
  createTempPrisma,
  removeTempPrisma,
  type TempPrisma,
} from "./prismaTestUtils";

const ISO = "2026-11-15T12:34:56.789Z";
const LATER = "2026-12-01T23:59:59.123Z";
const SEED_NOW = "2026-11-01T00:00:00.000Z";

let temp: TempPrisma;
let repository: Repository;
let db: ReturnType<typeof openReadOnlyDatabase>;

function makeOrder(
  id: string,
  totalAmountKobo: number,
  overrides: Partial<Order> = {},
): Order {
  return {
    id,
    reference: `TB-${id}`,
    buyerId: "usr_buyer",
    sellerId: "usr_seller",
    businessId: "biz_test",
    title: "Prisma order",
    description: "Prisma order",
    quantity: 1,
    totalAmountKobo,
    currency: "NGN",
    status: "draft",
    realm: "demo",
    version: 1,
    createdAt: ISO,
    updatedAt: ISO,
    agreement: {
      id: `agr_${id}`,
      orderId: id,
      acceptanceCriteria: "Done",
      cancellationTerms: "Terms",
      refundTerms: "Refund",
      deliveryDeadline: LATER,
      createdBySellerAt: ISO,
      acceptedByBuyerAt: null,
      milestones: [
        {
          id: `mil_${id}`,
          agreementId: `agr_${id}`,
          orderId: id,
          position: 1,
          title: "Milestone",
          description: "Milestone",
          amountKobo: totalAmountKobo,
          dueDate: LATER,
          status: "pending",
          submittedAt: null,
          approvedAt: null,
        },
      ],
    },
    auditLog: [
      {
        id: `aud_${id}`,
        orderId: id,
        actorId: "usr_seller",
        actorRole: "seller",
        action: "order.created",
        event: "send_agreement",
        description: "Created",
        milestoneId: null,
        fromStatus: null,
        toStatus: "awaiting_acceptance",
        createdAt: ISO,
      },
    ],
    ...overrides,
  };
}

function makeDispute(id: string, orderId: string, overrides: Partial<Dispute> = {}): Dispute {
  return {
    id,
    orderId,
    milestoneId: null,
    raisedBy: "usr_buyer",
    assignedReviewerId: "usr_reviewer",
    reasonCategory: "work_not_delivered",
    description: "Dispute",
    status: "under_review",
    responseDeadlineAt: LATER,
    heldAtOpeningKobo: 100_000,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: ISO,
    updatedAt: ISO,
    resolvedAt: null,
    ...overrides,
  };
}

function makePayment(id: string): PaymentRecord {
  return {
    id,
    orderId: "ord_missing_is_fine",
    milestoneId: null,
    type: "funding",
    amountKobo: 100_000,
    currency: "NGN",
    status: "succeeded",
    reference: `ref_${id}`,
    eventId: null,
    simulated: true,
    createdAt: ISO,
  };
}

beforeAll(async () => {
  temp = await createTempPrisma(SEED_NOW);
  repository = temp.repository;
  db = openReadOnlyDatabase(temp.filePath);

  await repository.createOrder(
    makeOrder("ord_check_decision", 100_000, {
      status: "awaiting_delivery",
    }),
  );
  await repository.createOrder(
    makeOrder("ord_check_attempt", 100_000, {
      status: "in_progress",
    }),
  );
  await repository.createOrder(
    makeOrder("ord_check_completed", 100_000, {
      status: "completed",
    }),
  );
  await repository.createOrder(
    makeOrder("ord_check_cancelled", 100_000, {
      status: "cancelled",
    }),
  );

  await repository.createDispute(
    makeDispute("dis_check_decision", "ord_check_decision", {
      status: "resolved_buyer",
      outcome: "buyer_upheld",
      resolvedAt: ISO,
      decision: {
        outcome: "buyer_upheld",
        amountKobo: 100_000,
        releaseKobo: 0,
        refundKobo: 100_000,
        explanation: "Refund.",
        reviewerId: "usr_reviewer",
        decidedAt: ISO,
        idempotencyKey: "dispute:dis_check_decision:refund",
      },
    }),
  );

  await repository.createDispute(
    makeDispute("dis_check_attempt", "ord_check_attempt"),
  );
  await repository.createDisputeDecisionAttempt({
    id: "att_check",
    disputeId: "dis_check_attempt",
    outcome: "buyer_upheld",
    amountKobo: 100_000,
    releaseKobo: 40_000,
    refundKobo: 60_000,
    explanation: "Split.",
    reviewerId: "usr_reviewer",
    startedAt: ISO,
    completedAt: null,
    releaseLeg: {
      reference: "pay_dispute_dis_check_attempt_release",
      idempotencyKey: "dispute:dis_check_attempt:release",
      amountKobo: 40_000,
      done: false,
    },
    refundLeg: {
      reference: "pay_refund_dis_check_attempt",
      idempotencyKey: "dispute:dis_check_attempt:refund",
      amountKobo: 60_000,
      done: false,
    },
  });

  await repository.createOrder(
    makeOrder("ord_seed_for_checks", 100_000, {
      status: "awaiting_acceptance",
    }),
  );

  db.prepare(
    `INSERT OR IGNORE INTO "SellerVerification" ("businessId") VALUES ('biz_check')`,
  ).run();

  db.prepare(
    `INSERT INTO "LedgerEntry" ("id","paymentReference","orderId","milestoneId","type","amountKobo","idempotencyKey","createdAt") VALUES ('led_trigger','ref','ord',NULL,'funded',1,'ledger:trigger','${ISO}')`,
  ).run();
  db.prepare(
    `INSERT INTO "AuditLogEntry" ("id","orderId","actorId","actorRole","action","event","description","milestoneId","fromStatus","toStatus","reason","createdAt") SELECT 'aud_trigger', "id", 'usr_x', 'buyer', 'order.created', 'fund_order', 'x', NULL, NULL, NULL, NULL, '${ISO}' FROM "Order" LIMIT 1`,
  ).run();
  db.prepare(
    `INSERT INTO "Evidence" ("id","orderId","milestoneId","submittedBy","type","title","description","url","createdAt") VALUES ('ev_trigger','ord','mil','usr','note','x','x',NULL,'${ISO}')`,
  ).run();
  db.prepare(
    `INSERT INTO "DisputeEvidence" ("id","disputeId","orderId","milestoneId","submittedBy","submittedByRole","description","url","isClaim","createdAt") SELECT 'dev_trigger', "id", "orderId", NULL, 'usr', 'buyer', 'x', NULL, 1, '${ISO}' FROM "Dispute" LIMIT 1`,
  ).run();
  db.prepare(
    `INSERT INTO "ProcessedPaymentEvent" ("eventId","paymentReference","type","amountKobo","currency","timestamp","processedAt") VALUES ('evt_trigger','ref','funding.succeeded',1,'NGN','${ISO}','${ISO}')`,
  ).run();
  db.prepare(
    `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") SELECT 'trust_trigger','trust:trigger',"sellerId","id",'completed','${ISO}','${ISO}','x','on_time','2026-11-01','2026-11-01','2026-11-01',1,NULL,NULL,NULL,NULL FROM "Order" WHERE "id" = 'ord_check_completed'`,
  ).run();
});

afterAll(async () => {
  db?.close();
  await repository?.close();
  if (temp) {
    removeTempPrisma(temp);
  }
});

describe("Prisma BigInt and timestamp mapping", () => {
  it("round-trips kobo above 2.2 billion and at MAX_SAFE_INTEGER", async () => {
    await repository.createOrder(
      makeOrder("ord_2_2b", 2_200_000_000),
    );
    await repository.createOrder(
      makeOrder("ord_max_safe", Number.MAX_SAFE_INTEGER),
    );

    const above = await repository.getOrder("ord_2_2b");
    const max = await repository.getOrder("ord_max_safe");

    expect(above?.totalAmountKobo).toBe(2_200_000_000);
    expect(above?.agreement?.milestones[0].amountKobo).toBe(2_200_000_000);
    expect(max?.totalAmountKobo).toBe(Number.MAX_SAFE_INTEGER);
    expect(max?.agreement?.milestones[0].amountKobo).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });

  it("rejects kobo outside the safe integer range", async () => {
    await expect(
      repository.createOrder(
        makeOrder("ord_unsafe", Number.MAX_SAFE_INTEGER + 1),
      ),
    ).rejects.toMatchObject({
      code: "REPOSITORY_CONSTRAINT_VIOLATION",
      resource: "order",
      constraint: "totalAmountKobo must be a positive integer",
    });
  });

  it("preserves ISO text timestamps including deliveryDeadline", async () => {
    await repository.createOrder(makeOrder("ord_iso", 100_000));
    const order = await repository.getOrder("ord_iso");

    expect(order?.createdAt).toBe(ISO);
    expect(order?.updatedAt).toBe(ISO);
    expect(order?.agreement?.deliveryDeadline).toBe(LATER);
    expect(order?.agreement?.milestones[0].dueDate).toBe(LATER);
    expect(order?.auditLog?.[0].createdAt).toBe(ISO);
  });

  it("round-trips payment and ledger kobo values", async () => {
    const amount = Number.MAX_SAFE_INTEGER;
    await repository.createPayment(
      makePaymentFromAmount("pay_high", amount),
    );
    await repository.appendLedgerEntry({
      id: "led_high",
      paymentReference: "ref_pay_high",
      orderId: "ord_missing_is_fine",
      milestoneId: null,
      type: "funded",
      amountKobo: amount,
      idempotencyKey: "ledger:pay_high",
      createdAt: ISO,
    });

    expect((await repository.getPaymentByReference("ref_pay_high"))?.amountKobo).toBe(
      amount,
    );
    expect(
      (await repository.getLedgerEntries()).find(
        (entry) => entry.id === "led_high",
      )?.amountKobo,
    ).toBe(amount);
  });
});

function makePaymentFromAmount(id: string, amountKobo: number): PaymentRecord {
  return { ...makePayment(id), amountKobo };
}

type CheckCase = {
  name: string;
  sql: string;
};

const checks: CheckCase[] = [
  {
    name: "User_role_check",
    sql: `UPDATE "User" SET "role" = 'owner' WHERE "id" = (SELECT "id" FROM "User" LIMIT 1)`,
  },
  {
    name: "Business_category_check",
    sql: `UPDATE "Business" SET "category" = 'tech' WHERE "id" = (SELECT "id" FROM "Business" LIMIT 1)`,
  },
  {
    name: "Order_quantity_check",
    sql: `UPDATE "Order" SET "quantity" = 0 WHERE "id" = (SELECT "id" FROM "Order" LIMIT 1)`,
  },
  {
    name: "Order_totalAmountKobo_check",
    sql: `UPDATE "Order" SET "totalAmountKobo" = 0 WHERE "id" = (SELECT "id" FROM "Order" LIMIT 1)`,
  },
  {
    name: "Order_currency_check",
    sql: `UPDATE "Order" SET "currency" = 'USD' WHERE "id" = (SELECT "id" FROM "Order" LIMIT 1)`,
  },
  {
    name: "Order_status_check",
    sql: `UPDATE "Order" SET "status" = 'pending' WHERE "id" = (SELECT "id" FROM "Order" LIMIT 1)`,
  },
  {
    name: "Order_version_check",
    sql: `UPDATE "Order" SET "version" = 0 WHERE "id" = (SELECT "id" FROM "Order" LIMIT 1)`,
  },
  {
    name: "Milestone_position_check",
    sql: `UPDATE "Milestone" SET "position" = 0 WHERE "id" = (SELECT "id" FROM "Milestone" LIMIT 1)`,
  },
  {
    name: "Milestone_amountKobo_check",
    sql: `UPDATE "Milestone" SET "amountKobo" = 0 WHERE "id" = (SELECT "id" FROM "Milestone" LIMIT 1)`,
  },
  {
    name: "Milestone_status_check",
    sql: `UPDATE "Milestone" SET "status" = 'done' WHERE "id" = (SELECT "id" FROM "Milestone" LIMIT 1)`,
  },
  {
    name: "AuditLogEntry_actorRole_check",
    sql: `INSERT INTO "AuditLogEntry" ("id","orderId","actorId","actorRole","action","event","description","milestoneId","fromStatus","toStatus","reason","createdAt") SELECT 'aud_bad_role', "id", 'usr_x', 'owner', 'order.created', 'fund_order', 'x', NULL, NULL, NULL, NULL, '${ISO}' FROM "Order" LIMIT 1`,
  },
  {
    name: "AuditLogEntry_action_check",
    sql: `INSERT INTO "AuditLogEntry" ("id","orderId","actorId","actorRole","action","event","description","milestoneId","fromStatus","toStatus","reason","createdAt") SELECT 'aud_bad_action', "id", 'usr_x', 'buyer', 'nope', 'fund_order', 'x', NULL, NULL, NULL, NULL, '${ISO}' FROM "Order" LIMIT 1`,
  },
  {
    name: "AuditLogEntry_event_check",
    sql: `INSERT INTO "AuditLogEntry" ("id","orderId","actorId","actorRole","action","event","description","milestoneId","fromStatus","toStatus","reason","createdAt") SELECT 'aud_bad_event', "id", 'usr_x', 'buyer', 'order.created', 'nope', 'x', NULL, NULL, NULL, NULL, '${ISO}' FROM "Order" LIMIT 1`,
  },
  {
    name: "AuditLogEntry_fromStatus_check",
    sql: `INSERT INTO "AuditLogEntry" ("id","orderId","actorId","actorRole","action","event","description","milestoneId","fromStatus","toStatus","reason","createdAt") SELECT 'aud_bad_from', "id", 'usr_x', 'buyer', 'order.created', 'fund_order', 'x', NULL, 'pending', NULL, NULL, '${ISO}' FROM "Order" LIMIT 1`,
  },
  {
    name: "AuditLogEntry_toStatus_check",
    sql: `INSERT INTO "AuditLogEntry" ("id","orderId","actorId","actorRole","action","event","description","milestoneId","fromStatus","toStatus","reason","createdAt") SELECT 'aud_bad_to', "id", 'usr_x', 'buyer', 'order.created', 'fund_order', 'x', NULL, NULL, 'pending', NULL, '${ISO}' FROM "Order" LIMIT 1`,
  },
  {
    name: "Payment_type_check",
    sql: `UPDATE "Payment" SET "type" = 'payout' WHERE "id" = (SELECT "id" FROM "Payment" LIMIT 1)`,
  },
  {
    name: "Payment_amountKobo_check",
    sql: `UPDATE "Payment" SET "amountKobo" = 0 WHERE "id" = (SELECT "id" FROM "Payment" LIMIT 1)`,
  },
  {
    name: "Payment_currency_check",
    sql: `UPDATE "Payment" SET "currency" = 'USD' WHERE "id" = (SELECT "id" FROM "Payment" LIMIT 1)`,
  },
  {
    name: "Payment_status_check",
    sql: `UPDATE "Payment" SET "status" = 'settled' WHERE "id" = (SELECT "id" FROM "Payment" LIMIT 1)`,
  },
  {
    name: "LedgerEntry_type_check",
    sql: `INSERT INTO "LedgerEntry" ("id","paymentReference","orderId","milestoneId","type","amountKobo","idempotencyKey","createdAt") VALUES ('led_bad_type','ref','ord',NULL,'paid',1,'ledger:bad:type','${ISO}')`,
  },
  {
    name: "LedgerEntry_amountKobo_check",
    sql: `INSERT INTO "LedgerEntry" ("id","paymentReference","orderId","milestoneId","type","amountKobo","idempotencyKey","createdAt") VALUES ('led_bad_amount','ref','ord',NULL,'funded',0,'ledger:bad:amount','${ISO}')`,
  },
  {
    name: "Evidence_type_check",
    sql: `INSERT INTO "Evidence" ("id","orderId","milestoneId","submittedBy","type","title","description","url","createdAt") VALUES ('ev_bad','ord','mil','usr','video','x','x',NULL,'${ISO}')`,
  },
  {
    name: "Dispute_reasonCategory_check",
    sql: `UPDATE "Dispute" SET "reasonCategory" = 'other_bad' WHERE "id" = (SELECT "id" FROM "Dispute" LIMIT 1)`,
  },
  {
    name: "Dispute_status_check",
    sql: `UPDATE "Dispute" SET "status" = 'closed' WHERE "id" = (SELECT "id" FROM "Dispute" LIMIT 1)`,
  },
  {
    name: "Dispute_heldAtOpeningKobo_check",
    sql: `UPDATE "Dispute" SET "heldAtOpeningKobo" = -1 WHERE "id" = (SELECT "id" FROM "Dispute" LIMIT 1)`,
  },
  {
    name: "Dispute_outcome_check",
    sql: `UPDATE "Dispute" SET "outcome" = 'nope' WHERE "id" = (SELECT "id" FROM "Dispute" LIMIT 1)`,
  },
  {
    name: "Dispute_version_check",
    sql: `UPDATE "Dispute" SET "version" = 0 WHERE "id" = (SELECT "id" FROM "Dispute" LIMIT 1)`,
  },
  {
    name: "DisputeEvidence_submittedByRole_check",
    sql: `INSERT INTO "DisputeEvidence" ("id","disputeId","orderId","milestoneId","submittedBy","submittedByRole","description","url","isClaim","createdAt") SELECT 'dev_bad', "id", "orderId", NULL, 'usr', 'owner', 'x', NULL, 1, '${ISO}' FROM "Dispute" LIMIT 1`,
  },
  {
    name: "DisputeDecision_outcome_check",
    sql: `UPDATE "DisputeDecision" SET "outcome" = 'nope' WHERE "disputeId" = (SELECT "disputeId" FROM "DisputeDecision" LIMIT 1)`,
  },
  {
    name: "DisputeDecision_amountKobo_check",
    sql: `UPDATE "DisputeDecision" SET "amountKobo" = -1 WHERE "disputeId" = (SELECT "disputeId" FROM "DisputeDecision" LIMIT 1)`,
  },
  {
    name: "DisputeDecision_releaseKobo_check",
    sql: `UPDATE "DisputeDecision" SET "releaseKobo" = -1 WHERE "disputeId" = (SELECT "disputeId" FROM "DisputeDecision" LIMIT 1)`,
  },
  {
    name: "DisputeDecision_refundKobo_check",
    sql: `UPDATE "DisputeDecision" SET "refundKobo" = -1 WHERE "disputeId" = (SELECT "disputeId" FROM "DisputeDecision" LIMIT 1)`,
  },
  {
    name: "DisputeDecisionAttempt_outcome_check",
    sql: `UPDATE "DisputeDecisionAttempt" SET "outcome" = 'nope' WHERE "id" = (SELECT "id" FROM "DisputeDecisionAttempt" LIMIT 1)`,
  },
  {
    name: "DisputeDecisionAttempt_amountKobo_check",
    sql: `UPDATE "DisputeDecisionAttempt" SET "amountKobo" = -1 WHERE "id" = (SELECT "id" FROM "DisputeDecisionAttempt" LIMIT 1)`,
  },
  {
    name: "DisputeDecisionAttempt_releaseKobo_check",
    sql: `UPDATE "DisputeDecisionAttempt" SET "releaseKobo" = -1 WHERE "id" = (SELECT "id" FROM "DisputeDecisionAttempt" LIMIT 1)`,
  },
  {
    name: "DisputeDecisionAttempt_refundKobo_check",
    sql: `UPDATE "DisputeDecisionAttempt" SET "refundKobo" = -1 WHERE "id" = (SELECT "id" FROM "DisputeDecisionAttempt" LIMIT 1)`,
  },
  {
    name: "DisputeDecisionLeg_kind_check",
    sql: `UPDATE "DisputeDecisionLeg" SET "kind" = 'adjustment' WHERE "rowid" = (SELECT "rowid" FROM "DisputeDecisionLeg" LIMIT 1)`,
  },
  {
    name: "DisputeDecisionLeg_amountKobo_check",
    sql: `UPDATE "DisputeDecisionLeg" SET "amountKobo" = 0 WHERE "rowid" = (SELECT "rowid" FROM "DisputeDecisionLeg" LIMIT 1)`,
  },
  {
    name: "SellerTrustEvent_kind_check",
    sql: `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") SELECT 'trust_bad_kind','trust:bad:kind',"sellerId","id",'refunded','${ISO}','${ISO}','x',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL FROM "Order" LIMIT 1`,
  },
  {
    name: "SellerTrustEvent_timing_check",
    sql: `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") SELECT 'trust_bad_timing','trust:bad:timing',"sellerId","id",'completed','${ISO}','${ISO}','x','early',NULL,NULL,NULL,1,NULL,NULL,NULL,NULL FROM "Order" WHERE "id" = 'ord_check_completed'`,
  },
  {
    name: "SellerTrustEvent_cancelledBy_check",
    sql: `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") SELECT 'trust_bad_by','trust:bad:by',"sellerId","id",'cancelled','${ISO}','${ISO}','x',NULL,NULL,NULL,NULL,NULL,'reviewer','draft',NULL,NULL FROM "Order" WHERE "id" = 'ord_check_cancelled'`,
  },
  {
    name: "SellerTrustEvent_fromStatus_check",
    sql: `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") SELECT 'trust_bad_from','trust:bad:from',"sellerId","id",'cancelled','${ISO}','${ISO}','x',NULL,NULL,NULL,NULL,NULL,'buyer','pending',NULL,NULL FROM "Order" WHERE "id" = 'ord_check_cancelled'`,
  },
  {
    name: "SellerTrustEvent_outcome_check",
    sql: `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") SELECT 'trust_bad_outcome','trust:bad:outcome',"sellerId","id",'completed','${ISO}','${ISO}','x',NULL,NULL,NULL,NULL,1,NULL,NULL,NULL,'nope' FROM "Order" WHERE "id" = 'ord_check_completed'`,
  },
  {
    name: "SellerTrustEvent_orderValueKobo_check",
    sql: `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") SELECT 'trust_bad_value','trust:bad:value',"sellerId","id",'completed','${ISO}','${ISO}','x',NULL,NULL,NULL,NULL,-1,NULL,NULL,NULL,NULL FROM "Order" WHERE "id" = 'ord_check_completed'`,
  },
  {
    name: "SellerVerificationCheck_name_check",
    sql: `UPDATE "SellerVerificationCheck" SET "name" = 'address' WHERE "id" = (SELECT "id" FROM "SellerVerificationCheck" LIMIT 1)`,
  },
  {
    name: "SellerVerificationCheck_status_check",
    sql: `UPDATE "SellerVerificationCheck" SET "status" = 'verified' WHERE "id" = (SELECT "id" FROM "SellerVerificationCheck" LIMIT 1)`,
  },
  {
    name: "ProcessedPaymentEvent_type_check",
    sql: `INSERT INTO "ProcessedPaymentEvent" ("eventId","paymentReference","type","amountKobo","currency","timestamp","processedAt") VALUES ('evt_bad_type','ref','payout.succeeded',1,'NGN','${ISO}','${ISO}')`,
  },
  {
    name: "ProcessedPaymentEvent_amountKobo_check",
    sql: `INSERT INTO "ProcessedPaymentEvent" ("eventId","paymentReference","type","amountKobo","currency","timestamp","processedAt") VALUES ('evt_bad_amount','ref','funding.succeeded',0,'NGN','${ISO}','${ISO}')`,
  },
  {
    name: "ProcessedPaymentEvent_currency_check",
    sql: `INSERT INTO "ProcessedPaymentEvent" ("eventId","paymentReference","type","amountKobo","currency","timestamp","processedAt") VALUES ('evt_bad_currency','ref','funding.succeeded',1,'USD','${ISO}','${ISO}')`,
  },
];

describe("Prisma CHECK constraints", () => {
  it.each(checks)("$name rejects invalid values", ({ name, sql }) => {
    expect(() => db.prepare(sql).run(), name).toThrow(name);
  });
});

describe("Prisma partial index", () => {
  it("allows only one open or under-review dispute per order", async () => {
    const order = makeOrder("ord_unique_dispute", 100_000);
    await repository.createOrder(order);
    await repository.createDispute(
      makeDispute("dis_unique_1", order.id, { status: "open" }),
    );

    await expect(
      repository.createDispute(
        makeDispute("dis_unique_2", order.id, { status: "under_review" }),
      ),
    ).rejects.toMatchObject({
      code: "REPOSITORY_CONSTRAINT_VIOLATION",
    });

    await repository.createDispute(
      makeDispute("dis_unique_3", order.id, { status: "resolved_buyer" }),
    );
  });
});

const appendOnlyTables = [
  "LedgerEntry",
  "AuditLogEntry",
  "Evidence",
  "DisputeEvidence",
  "ProcessedPaymentEvent",
  "SellerTrustEvent",
];

describe("Prisma seller trust backstop", () => {
  async function completedOrder() {
    const existing = await repository.getOrder("ord_trust_repo");

    if (existing) {
      return existing;
    }

    const order = makeOrder("ord_trust_repo", 100_000, {
      status: "completed",
      auditLog: [
        {
          id: "aud_trust_mark",
          orderId: "ord_trust_repo",
          actorId: "usr_seller",
          actorRole: "seller",
          action: "delivery.marked",
          event: "mark_delivered",
          description: "Seller marked delivery.",
          milestoneId: null,
          fromStatus: "in_progress",
          toStatus: "awaiting_delivery",
          createdAt: "2026-11-10T09:00:00.000Z",
        },
        {
          id: "aud_trust_confirm",
          orderId: "ord_trust_repo",
          actorId: "usr_buyer",
          actorRole: "buyer",
          action: "delivery.confirmed",
          event: "confirm_delivery",
          description: "Buyer confirmed delivery.",
          milestoneId: null,
          fromStatus: "awaiting_delivery",
          toStatus: "completed",
          createdAt: "2026-11-11T09:00:00.000Z",
        },
      ],
    });

    await repository.createOrder(order);
    return order;
  }

  function trustInsertSql(values: {
    id: string;
    sourceKey: string;
    sellerId: string;
    orderId: string;
    kind?: "completed" | "dispute";
    disputeId: string | null;
    outcome: string | null;
  }): string {
    const disputeId = values.disputeId
      ? `'${values.disputeId}'`
      : "NULL";
    const outcome = values.outcome ? `'${values.outcome}'` : "NULL";

    return `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") VALUES ('${values.id}','${values.sourceKey}','${values.sellerId}','${values.orderId}','${values.kind ?? "completed"}','${ISO}','${ISO}','x','on_time','2026-11-01','2026-11-01','2026-11-01',1,NULL,NULL,${disputeId},${outcome})`;
  }

  it("returns the existing event for an identical duplicate source key", async () => {
    const order = await completedOrder();
    const event = buildCompletionEvent(order, ISO);

    expect(event).not.toBeNull();

    if (!event) {
      return;
    }

    const first = await repository.appendSellerTrustEvent(event);
    const second = await repository.appendSellerTrustEvent(event);

    expect(first.appended).toBe(true);
    expect(second.appended).toBe(false);
    expect(second.event.id).toBe(first.event.id);
  });

  it("rejects a reused source key with different event data", async () => {
    const order = await completedOrder();
    const event = buildCompletionEvent(order, ISO);

    expect(event).not.toBeNull();

    if (!event) {
      return;
    }

    await repository.appendSellerTrustEvent(event);

    await expect(
      repository.appendSellerTrustEvent({
        ...event,
        note: "Tampered duplicate.",
      }),
    ).rejects.toMatchObject({
      code: "REPOSITORY_UNIQUE_CONFLICT",
      field: "sourceKey",
    });
  });

  it("rejects a seller that does not match the stored order", async () => {
    const order = await completedOrder();
    const event = buildCompletionEvent(order, ISO);

    expect(event).not.toBeNull();

    if (!event) {
      return;
    }

    await expect(
      repository.appendSellerTrustEvent({
        ...event,
        id: "trust_wrong_seller",
        sourceKey: "order:ord_trust_repo:wrong-seller",
        sellerId: "usr_wrong_seller",
      }),
    ).rejects.toMatchObject({
      code: "REPOSITORY_CONSTRAINT_VIOLATION",
      resource: "seller trust event",
    });
  });

  it("rejects a direct completed event whose seller does not match the order", async () => {
    await completedOrder();

    expect(() =>
      db
        .prepare(
          trustInsertSql({
            id: "trust_direct_wrong_seller",
            sourceKey: "direct:wrong-seller",
            sellerId: "usr_wrong_seller",
            orderId: "ord_trust_repo",
            disputeId: null,
            outcome: null,
          }),
        )
        .run(),
    ).toThrow("seller does not match order");
  });

  it("rejects a direct dispute event that belongs to another order", async () => {
    await completedOrder();

    expect(() =>
      db
        .prepare(
          trustInsertSql({
            id: "trust_direct_wrong_dispute",
            sourceKey: "direct:wrong-dispute",
            sellerId: "usr_seller",
            orderId: "ord_trust_repo",
            kind: "dispute",
            disputeId: "dis_check_decision",
            outcome: "buyer_upheld",
          }),
        )
        .run(),
    ).toThrow("dispute does not match order");
  });
});

describe("Prisma seller trust status consistency", () => {
  function insertTrustEvent(input: {
    id: string;
    sourceKey: string;
    kind: "completed" | "cancelled" | "dispute";
    orderId: string;
    sellerId: string;
    disputeId?: string | null;
    outcome?: string | null;
    cancelledBy?: string | null;
    fromStatus?: string | null;
  }) {
    const disputeId = input.disputeId ? `'${input.disputeId}'` : "NULL";
    const outcome = input.outcome ? `'${input.outcome}'` : "NULL";
    const cancelledBy = input.cancelledBy
      ? `'${input.cancelledBy}'`
      : "NULL";
    const fromStatus = input.fromStatus
      ? `'${input.fromStatus}'`
      : "NULL";

    db.prepare(
      `INSERT INTO "SellerTrustEvent" ("id","sourceKey","sellerId","orderId","kind","occurredAt","recordedAt","note","timing","deadlineDate","deliveredDate","completedDate","orderValueKobo","cancelledBy","fromStatus","disputeId","outcome") VALUES ('${input.id}','${input.sourceKey}','${input.sellerId}','${input.orderId}','${input.kind}','${ISO}','${ISO}','x',NULL,NULL,NULL,NULL,1,${cancelledBy},${fromStatus},${disputeId},${outcome})`,
    ).run();
  }

  it("accepts a completed event only for a completed order", () => {
    insertTrustEvent({
      id: "trust_valid_completed",
      sourceKey: "trust:valid:completed",
      kind: "completed",
      orderId: "ord_check_completed",
      sellerId: "usr_seller",
    });

    expect(() =>
      insertTrustEvent({
        id: "trust_invalid_completed",
        sourceKey: "trust:invalid:completed",
        kind: "completed",
        orderId: "ord_check_attempt",
        sellerId: "usr_seller",
      }),
    ).toThrow("completed requires a completed order");
  });

  it("accepts a cancelled event only for a cancelled order", () => {
    insertTrustEvent({
      id: "trust_valid_cancelled",
      sourceKey: "trust:valid:cancelled",
      kind: "cancelled",
      orderId: "ord_check_cancelled",
      sellerId: "usr_seller",
      cancelledBy: "buyer",
      fromStatus: "awaiting_acceptance",
    });

    expect(() =>
      insertTrustEvent({
        id: "trust_invalid_cancelled",
        sourceKey: "trust:invalid:cancelled",
        kind: "cancelled",
        orderId: "ord_check_decision",
        sellerId: "usr_seller",
        cancelledBy: "buyer",
        fromStatus: "awaiting_acceptance",
      }),
    ).toThrow("cancelled requires a cancelled order");
  });

  it("accepts a dispute event only for a matching resolved or withdrawn dispute", async () => {
    const order = makeOrder("ord_trust_withdrawn", 100_000, {
      status: "in_progress",
    });
    await repository.createOrder(order);
    await repository.createDispute(
      makeDispute("dis_trust_withdrawn", order.id, {
        status: "withdrawn",
        outcome: "withdrawn",
        resolvedAt: ISO,
      }),
    );

    insertTrustEvent({
      id: "trust_valid_dispute",
      sourceKey: "trust:valid:dispute",
      kind: "dispute",
      orderId: "ord_check_decision",
      sellerId: "usr_seller",
      disputeId: "dis_check_decision",
      outcome: "buyer_upheld",
    });
    insertTrustEvent({
      id: "trust_valid_withdrawn",
      sourceKey: "trust:valid:withdrawn",
      kind: "dispute",
      orderId: order.id,
      sellerId: order.sellerId,
      disputeId: "dis_trust_withdrawn",
      outcome: "withdrawn",
    });

    expect(() =>
      insertTrustEvent({
        id: "trust_invalid_unresolved",
        sourceKey: "trust:invalid:unresolved",
        kind: "dispute",
        orderId: "ord_check_attempt",
        sellerId: "usr_seller",
        disputeId: "dis_check_attempt",
        outcome: "buyer_upheld",
      }),
    ).toThrow("resolved dispute with matching outcome");

    expect(() =>
      insertTrustEvent({
        id: "trust_invalid_outcome",
        sourceKey: "trust:invalid:outcome",
        kind: "dispute",
        orderId: "ord_check_decision",
        sellerId: "usr_seller",
        disputeId: "dis_check_decision",
        outcome: "split",
      }),
    ).toThrow("resolved dispute with matching outcome");
  });
});

describe("Prisma append-only triggers", () => {
  it.each(
    appendOnlyTables.flatMap((table) => [
      { table, operation: "UPDATE" },
      { table, operation: "DELETE" },
    ]),
  )("$table rejects $operation", ({ table, operation }) => {
    const columns = db
      .prepare(`PRAGMA table_info('${table}')`)
      .all() as { name: string }[];
    const firstColumn = columns[0].name;
    const sql =
      operation === "UPDATE"
        ? `UPDATE "${table}" SET "${firstColumn}" = "${firstColumn}"`
        : `DELETE FROM "${table}"`;

    expect(() => db.prepare(sql).run()).toThrow(`${table} is append-only`);
  });
});
