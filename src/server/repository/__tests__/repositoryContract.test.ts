import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { Dispute, Order, PaymentRecord } from "@/types";

import {
  BusyError,
  ConstraintViolationError,
  NestedTransactionError,
  NotFoundError,
  RepositoryError,
  UniqueConflictError,
  VersionConflictError,
} from "../errors";
import { createPrismaRepository } from "../prisma";
import { prismaTestTemplatePath } from "../prisma/templates";
import type { DisputeDecisionAttempt, Repository } from "../types";

const SEED_NOW = "2026-11-01T00:00:00.000Z";

type Factory = {
  name: string;
  create: (filePath: string) => Repository | Promise<Repository>;
};

const implementations: Factory[] = [
  {
    name: "prisma",
    create: (filePath) =>
      createPrismaRepository(filePath, SEED_NOW, prismaTestTemplatePath(SEED_NOW)),
  },
];

const tempDirs: string[] = [];

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "ord_contract",
    reference: "TB-CONTRACT-1",
    buyerId: "usr_buyer",
    sellerId: "usr_seller",
    businessId: "biz_test",
    title: "Contract order",
    description: "Contract order",
    quantity: 1,
    totalAmountKobo: 100_000,
    currency: "NGN",
    status: "draft",
    realm: "demo",
    version: 1,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    agreement: null,
    ...overrides,
  };
}

function makeDispute(overrides: Partial<Dispute> = {}): Dispute {
  return {
    id: "dis_contract",
    orderId: "ord_contract",
    milestoneId: null,
    raisedBy: "usr_buyer",
    assignedReviewerId: "usr_reviewer",
    reasonCategory: "work_not_delivered",
    description: "Contract dispute.",
    status: "under_review",
    responseDeadlineAt: "2026-11-10T00:00:00.000Z",
    heldAtOpeningKobo: 100_000,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-02T00:00:00.000Z",
    updatedAt: "2026-11-02T00:00:00.000Z",
    resolvedAt: null,
    ...overrides,
  };
}

function makePayment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: "pay_contract",
    orderId: "ord_contract",
    milestoneId: null,
    type: "funding",
    amountKobo: 100_000,
    currency: "NGN",
    status: "succeeded",
    reference: "ref_contract",
    eventId: null,
    simulated: true,
    createdAt: "2026-11-02T00:00:00.000Z",
    ...overrides,
  };
}

function makeAttempt(
  overrides: Partial<DisputeDecisionAttempt> = {},
): DisputeDecisionAttempt {
  return {
    id: "att_contract",
    disputeId: "dis_contract",
    outcome: "buyer_upheld",
    amountKobo: 100_000,
    releaseKobo: 0,
    refundKobo: 100_000,
    explanation: "Refund.",
    reviewerId: "usr_reviewer",
    startedAt: "2026-11-05T00:00:00.000Z",
    completedAt: null,
    releaseLeg: null,
    refundLeg: {
      reference: "refund:dis_contract",
      idempotencyKey: "refund:dis_contract",
      amountKobo: 100_000,
      done: false,
    },
    ...overrides,
  };
}

describe("repository error contract", () => {
  it("exposes stable codes and actionable messages", () => {
    const errors: RepositoryError[] = [
      new UniqueConflictError("order", "id", "ord_1"),
      new NotFoundError("order", "ord_1"),
      new ConstraintViolationError("payment", "amountKobo > 0"),
      new BusyError("order"),
      new VersionConflictError("order", "ord_1", 1, 2),
      new NestedTransactionError(),
    ];

    expect(errors.map((error) => error.code)).toEqual([
      "REPOSITORY_UNIQUE_CONFLICT",
      "REPOSITORY_NOT_FOUND",
      "REPOSITORY_CONSTRAINT_VIOLATION",
      "REPOSITORY_BUSY",
      "REPOSITORY_VERSION_CONFLICT",
      "REPOSITORY_NESTED_TRANSACTION",
    ]);

    for (const error of errors) {
      expect(error.message.length).toBeGreaterThan(20);
      expect(error.message).toMatch(/\.$/);
    }
  });
});

describe.each(implementations)("$name repository contract", ({ create }) => {
  let repository: Repository;

  async function setup(): Promise<Repository> {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-repo-"));
    tempDirs.push(dir);
    repository = await create(path.join(dir, "db"));

    return repository;
  }

  afterEach(async () => {
    await repository?.close();

    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects duplicate unique keys with a typed conflict", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.createOrder(order);

    await expect(repo.createOrder(order)).rejects.toMatchObject({
      code: "REPOSITORY_UNIQUE_CONFLICT",
      field: "id",
      value: order.id,
    });
  });

  it("rolls back the order, agreement, milestones and audit entry when creation fails", async () => {
    const repo = await setup();

    function atomicOrder(id: string, reference: string): Order {
      return makeOrder({
        id,
        reference,
        agreement: {
          id: `agr_${id}`,
          orderId: id,
          acceptanceCriteria: "Accepted.",
          cancellationTerms: "Cancel before funding.",
          refundTerms: "Unapproved milestones are refunded.",
          deliveryDeadline: "2026-12-01T00:00:00.000Z",
          createdBySellerAt: "2026-10-01T00:00:00.000Z",
          acceptedByBuyerAt: null,
          milestones: [
            {
              id: `ms_${id}`,
              agreementId: `agr_${id}`,
              orderId: id,
              position: 1,
              title: "Only milestone",
              description: "Only milestone",
              amountKobo: 100_000,
              dueDate: "2026-11-15T00:00:00.000Z",
              status: "pending",
              submittedAt: null,
              approvedAt: null,
            },
          ],
        },
        auditLog: [
          {
            id: "aud_atomic_shared",
            orderId: id,
            actorId: "usr_seller",
            actorRole: "seller",
            action: "order.created",
            event: "send_agreement",
            description: "Created.",
            milestoneId: null,
            fromStatus: null,
            toStatus: "awaiting_acceptance",
            createdAt: "2026-10-01T00:00:00.000Z",
          },
        ],
      });
    }

    await repo.createOrder(atomicOrder("ord_atomic_1", "TB-ATOMIC-1"));

    await expect(
      repo.createOrder(atomicOrder("ord_atomic_2", "TB-ATOMIC-2")),
    ).rejects.toThrow();

    expect(await repo.getOrder("ord_atomic_2")).toBeNull();
    expect(
      (await repo.getOrders()).some((order) => order.id === "ord_atomic_2"),
    ).toBe(false);
  });

  it("rejects updates to missing records with a typed not-found error", async () => {
    const repo = await setup();

    await expect(
      repo.updateOrder(makeOrder({ id: "ord_missing" }), 1),
    ).rejects.toMatchObject({
      code: "REPOSITORY_NOT_FOUND",
      resource: "order",
      id: "ord_missing",
    });
  });

  it("rejects invalid amounts with a typed constraint violation", async () => {
    const repo = await setup();

    await expect(
      repo.createPayment(makePayment({ amountKobo: -1 })),
    ).rejects.toMatchObject({
      code: "REPOSITORY_CONSTRAINT_VIOLATION",
      resource: "payment",
      constraint: "amountKobo must be a positive integer",
    });
  });

  it("lets exactly one of two writers with the same version win", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.createOrder(order);

    const results = await Promise.allSettled([
      repo.updateOrder({ ...order, title: "Writer A" }, 1),
      repo.updateOrder({ ...order, title: "Writer B" }, 1),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect((await repo.getOrder(order.id))?.version).toBe(2);
  });

  it("rejects a stale version even when updatedAt is identical", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.createOrder(order);
    await repo.updateOrder({ ...order, title: "First" }, 1);

    await expect(
      repo.updateOrder({ ...order, title: "Stale" }, 1),
    ).rejects.toMatchObject({
      code: "REPOSITORY_VERSION_CONFLICT",
      expectedVersion: 1,
      actualVersion: 2,
    });
  });

  it("increases the version by exactly one per successful write", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.createOrder(order);
    const second = await repo.updateOrder({ ...order, title: "Second" }, 1);
    const third = await repo.updateOrder({ ...second, title: "Third" }, 2);

    expect(second.version).toBe(2);
    expect(third.version).toBe(3);
    expect((await repo.getOrder(order.id))?.version).toBe(3);
  });

  it("does not bump the version when a transaction rolls back", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.createOrder(order);

    await expect(
      repo.transaction(async (tx) => {
        const saved = await tx.updateOrder(
          { ...order, title: "Rolled back" },
          1,
        );

        expect(saved.version).toBe(2);
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");

    const after = await repo.getOrder(order.id);

    expect(after?.version).toBe(1);
    expect(after?.title).toBe(order.title);
  });

  it("commits every write in a transaction together", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.createOrder(order);

    const saved = await repo.transaction(async (tx) =>
      tx.updateOrder({ ...order, title: "Committed" }, 1),
    );

    expect(saved.version).toBe(2);
    expect((await repo.getOrder(order.id))?.version).toBe(2);
    expect((await repo.getOrder(order.id))?.title).toBe("Committed");
  });

  it("reads its own uncommitted writes inside a transaction", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.transaction(async (tx) => {
      await tx.createOrder(order);

      expect((await tx.getOrder(order.id))?.title).toBe(order.title);
      expect(
        (await tx.getOrders()).some((item) => item.id === order.id),
      ).toBe(true);
    });

    expect((await repo.getOrder(order.id))?.title).toBe(order.title);
  });

  it("rolls back every write when an error happens mid-operation", async () => {
    const repo = await setup();
    const order = makeOrder();

    await repo.createOrder(order);
    const paymentsBefore = (await repo.getPayments()).length;

    await expect(
      repo.transaction(async (tx) => {
        await tx.updateOrder({ ...order, title: "Changed" }, 1);
        await tx.createPayment(makePayment());

        throw new Error("mid-operation rollback");
      }),
    ).rejects.toThrow("mid-operation rollback");

    expect((await repo.getOrder(order.id))?.version).toBe(1);
    expect((await repo.getOrder(order.id))?.title).toBe(order.title);
    expect(await repo.getPayments()).toHaveLength(paymentsBefore);
  });

  it("rejects nested transactions", async () => {
    const repo = await setup();

    await expect(
      repo.transaction(async () => {
        await repo.transaction(async () => undefined);
      }),
    ).rejects.toMatchObject({
      code: "REPOSITORY_NESTED_TRANSACTION",
    });
  });

  it("returns decision attempts in the reconcile snapshot", async () => {
    const repo = await setup();
    const dispute = makeDispute();
    const attempt = makeAttempt();

    await repo.createDispute(dispute);
    await repo.createDisputeDecisionAttempt(attempt);
    await repo.markDisputeDecisionLegDone(dispute.id, "refund");

    const snapshot = await repo.getReconcileSnapshot();

    expect(snapshot.disputes).toContainEqual(
      expect.objectContaining({ id: dispute.id }),
    );
    expect(snapshot.decisionAttempts).toContainEqual(
      expect.objectContaining({
        disputeId: dispute.id,
        refundLeg: expect.objectContaining({ done: true }),
      }),
    );
  });
});
