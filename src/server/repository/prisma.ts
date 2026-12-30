import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";

import { Prisma } from "@prisma/client";

import { buildSeedData } from "./seedData";
import {
  buildCancellationEvent,
  buildCompletionEvent,
  buildDisputeEvent,
} from "@/server/sellerTrust";
import {
  ConstraintViolationError,
  NestedTransactionError,
  NotFoundError,
  UniqueConflictError,
  VersionConflictError,
} from "./errors";
import type {
  DisputeDecisionAttempt,
  DisputeDecisionLegKind,
  LedgerAppendResult,
  ReconcileSnapshot,
  Repository,
  RepositoryClient,
  TrustEventAppendResult,
} from "./types";
import type {
  AuthUser,
  Business,
  Dispute,
  EvidenceItem,
  Order,
  PaymentLedgerEntry,
  PaymentRecord,
  SellerTrustEvent,
  SellerVerification,
  SessionRecord,
  User,
} from "@/types";
import {
  agreementCreateData,
  attemptCreateData,
  auditCreateData,
  decisionCreateData,
  disputeCreateData,
  legCreateData,
  orderCreateData,
  orderScalars,
} from "./prisma/data";
import {
  attemptInclude,
  disputeInclude,
  mapAttempt,
  mapBusiness,
  mapDispute,
  mapEvidence,
  mapLedgerEntry,
  mapOrder,
  mapPayment,
  mapTrustEvent,
  mapUser,
  mapVerification,
  orderInclude,
  toKobo,
  toNullableKobo,
  type AttemptRow,
  type DisputeRow,
  type OrderRow,
  type VerificationRow,
} from "./prisma/mappers";
import {
  applyMigrations,
  configurePrismaClient,
  createPrismaClient,
  removeDatabase,
} from "./prisma/schema";
import { copyPrismaDatabase } from "./prisma/templates";
import { seedDemoContent, seedPrisma } from "./prisma/seed";
import { withSqliteBusyRetry } from "./retry";

type Db = Prisma.TransactionClient;

function isUniqueError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function disputeAttemptId(disputeId: string): string {
  return `att_${disputeId}`;
}

const TRUST_EVENT_DATA_FIELDS = [
  "sourceKey",
  "sellerId",
  "orderId",
  "kind",
  "occurredAt",
  "note",
  "timing",
  "deadlineDate",
  "deliveredDate",
  "completedDate",
  "orderValueKobo",
  "cancelledBy",
  "fromStatus",
  "disputeId",
  "outcome",
] as const;

function sameTrustEventData(
  expected: SellerTrustEvent,
  actual: SellerTrustEvent,
): boolean {
  return TRUST_EVENT_DATA_FIELDS.every((field) => {
    const expectedValue =
      (expected as Record<string, unknown>)[field] ?? null;
    const actualValue = (actual as Record<string, unknown>)[field] ?? null;

    return expectedValue === actualValue;
  });
}

function assertPositive(
  resource: string,
  field: string,
  value: number,
): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new ConstraintViolationError(
      resource,
      `${field} must be a positive integer`,
    );
  }
}

function assertNonNegative(
  resource: string,
  field: string,
  value: number,
): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new ConstraintViolationError(
      resource,
      `${field} must be a non-negative integer`,
    );
  }
}

export async function createPrismaRepository(
  filePath: string,
  seedNow: string,
  templatePath?: string,
): Promise<Repository> {
  const absolutePath = path.resolve(filePath);
  const shouldInitialize =
    !fs.existsSync(absolutePath) || fs.statSync(absolutePath).size === 0;
  const transactionContext = new AsyncLocalStorage<true>();
  let queue: Promise<unknown> = Promise.resolve();

  function runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const next = queue.then(work, work);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  if (shouldInitialize) {
    if (templatePath) {
      copyPrismaDatabase(templatePath, absolutePath);
    } else {
      removeDatabase(absolutePath);
      applyMigrations(absolutePath);
    }
  }

  let client = createPrismaClient(absolutePath);
  await configurePrismaClient(client);

  if (shouldInitialize && !templatePath) {
    await seedPrisma(client, buildSeedData(seedNow));
  }

  function makeClient(getDb: () => Db, inTransaction: boolean): RepositoryClient {
    async function write<T>(work: (db: Db) => Promise<T>): Promise<T> {
      if (inTransaction) {
        return work(getDb());
      }

      return runExclusive(() =>
        withSqliteBusyRetry(() => client.$transaction((tx) => work(tx))),
      );
    }

    async function readOrder(db: Db, id: string): Promise<OrderRow | null> {
      return db.order.findUnique({ where: { id }, include: orderInclude });
    }

    async function readDispute(
      db: Db,
      id: string,
    ): Promise<DisputeRow | null> {
      return db.dispute.findUnique({ where: { id }, include: disputeInclude });
    }

    async function readAttempt(db: Db, disputeId: string): Promise<AttemptRow> {
      const attempt = await db.disputeDecisionAttempt.findUnique({
        where: { disputeId },
        include: attemptInclude,
      });

      if (!attempt) {
        throw new NotFoundError("dispute decision attempt", disputeId);
      }

      return attempt;
    }

    async function expectedSellerTrustEvent(
      db: Db,
      event: SellerTrustEvent,
    ): Promise<SellerTrustEvent> {
      const orderRow = await readOrder(db, event.orderId);

      if (!orderRow) {
        throw new ConstraintViolationError(
          "seller trust event",
          `order "${event.orderId}" does not exist`,
        );
      }

      const order = mapOrder(orderRow);

      if (event.kind === "dispute") {
        if (!event.disputeId) {
          throw new ConstraintViolationError(
            "seller trust event",
            "a dispute event requires a disputeId",
          );
        }

        const disputeRow = await readDispute(db, event.disputeId);

        if (!disputeRow) {
          throw new ConstraintViolationError(
            "seller trust event",
            `dispute "${event.disputeId}" does not exist`,
          );
        }

        const dispute = mapDispute(disputeRow);

        if (dispute.orderId !== order.id) {
          throw new ConstraintViolationError(
            "seller trust event",
            "the dispute does not belong to the event order",
          );
        }

        const expected = buildDisputeEvent(dispute, order, event.recordedAt);

        if (!expected) {
          throw new ConstraintViolationError(
            "seller trust event",
            "the dispute has no recorded decision",
          );
        }

        return expected;
      }

      const expected =
        event.kind === "completed"
          ? buildCompletionEvent(order, event.recordedAt)
          : buildCancellationEvent(order, event.recordedAt);

      if (!expected) {
        throw new ConstraintViolationError(
          "seller trust event",
          `order "${event.orderId}" has no recorded ${event.kind} outcome`,
        );
      }

      return expected;
    }

    return {
      async getUsers(): Promise<User[]> {
        const rows = await getDb().user.findMany({ orderBy: { id: "asc" } });
        return rows.map(mapUser);
      },
      async getUser(id: string): Promise<User | null> {
        const row = await getDb().user.findUnique({ where: { id } });
        return row ? mapUser(row) : null;
      },
      async getUserByEmail(email: string, realm: string): Promise<User | null> {
        const row = await getDb().user.findUnique({
          where: { realm_email: { realm, email } },
        });
        return row ? mapUser(row) : null;
      },
      async getAuthUserByEmail(
        email: string,
        realm: string,
      ): Promise<AuthUser | null> {
        const row = await getDb().user.findUnique({
          where: { realm_email: { realm, email } },
        });

        return row
          ? { user: mapUser(row), passwordHash: row.passwordHash }
          : null;
      },
      async getAuthUserById(id: string): Promise<AuthUser | null> {
        const row = await getDb().user.findUnique({ where: { id } });

        return row
          ? { user: mapUser(row), passwordHash: row.passwordHash }
          : null;
      },
      async createUser(
        user: User,
        passwordHash: string | null,
      ): Promise<User> {
        return write(async (db) => {
          const row = await db.user.create({
            data: {
              id: user.id,
              fullName: user.fullName,
              email: user.email,
              role: user.role,
              businessId: user.businessId,
              realm: user.realm,
              passwordHash,
              createdAt: user.createdAt,
            },
          });

          return mapUser(row);
        });
      },
      async setUserBusinessId(
        userId: string,
        businessId: string,
      ): Promise<void> {
        await write((db) =>
          db.user.update({
            where: { id: userId },
            data: { businessId },
          }),
        );
      },
      async setUserPasswordHash(
        userId: string,
        passwordHash: string,
      ): Promise<void> {
        await write((db) =>
          db.user.update({
            where: { id: userId },
            data: { passwordHash },
          }),
        );
      },
      async getBusinesses(): Promise<Business[]> {
        const rows = await getDb().business.findMany();
        return rows.map(mapBusiness);
      },
      async getBusiness(id: string): Promise<Business | null> {
        const row = await getDb().business.findUnique({ where: { id } });
        return row ? mapBusiness(row) : null;
      },
      async createBusiness(business: Business): Promise<Business> {
        return write(async (db) => {
          const row = await db.business.create({
            data: {
              id: business.id,
              ownerId: business.ownerId,
              name: business.name,
              category: business.category,
              description: business.description,
              location: business.location,
              realm: business.realm,
            },
          });

          return mapBusiness(row);
        });
      },
      async getOrders(): Promise<Order[]> {
        const rows = await getDb().order.findMany({
          include: orderInclude,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapOrder);
      },
      async getOrder(id: string): Promise<Order | null> {
        const row = await readOrder(getDb(), id);
        return row ? mapOrder(row) : null;
      },
      async createOrder(order: Order): Promise<Order> {
        return write(async (db) => {
          assertPositive("order", "totalAmountKobo", order.totalAmountKobo);

          if (await db.order.findUnique({ where: { id: order.id } })) {
            throw new UniqueConflictError("order", "id", order.id);
          }

          if (
            await db.order.findUnique({ where: { reference: order.reference } })
          ) {
            throw new UniqueConflictError(
              "order",
              "reference",
              order.reference,
            );
          }

          const row = await db.order.create({
            data: orderCreateData(order),
            include: orderInclude,
          });

          return mapOrder(row);
        });
      },
      async updateOrder(
        order: Order,
        expectedVersion: number,
      ): Promise<Order> {
        return write(async (db) => {
          assertPositive("order", "totalAmountKobo", order.totalAmountKobo);
          const updated = await db.order.updateMany({
            where: { id: order.id, version: expectedVersion },
            data: { ...orderScalars(order), version: expectedVersion + 1 },
          });

          if (updated.count === 0) {
            const current = await db.order.findUnique({
              where: { id: order.id },
            });

            if (!current) {
              throw new NotFoundError("order", order.id);
            }

            throw new VersionConflictError(
              "order",
              order.id,
              expectedVersion,
              current.version,
            );
          }

          await db.orderAgreement.deleteMany({
            where: { orderId: order.id },
          });

          if (order.agreement) {
            await db.orderAgreement.create({
              data: {
                ...agreementCreateData(order.agreement),
                order: { connect: { id: order.id } },
              },
            });
          }

          if (order.auditLog?.length) {
            const existing = await db.auditLogEntry.findMany({
              where: {
                id: { in: order.auditLog.map((entry) => entry.id) },
              },
              select: { id: true },
            });
            const known = new Set(existing.map((entry) => entry.id));
            const missing = order.auditLog.filter(
              (entry) => !known.has(entry.id),
            );

            if (missing.length > 0) {
              await db.auditLogEntry.createMany({
                data: missing.map((entry) => ({
                  ...auditCreateData(entry),
                  orderId: order.id,
                })),
              });
            }
          }

          const row = await readOrder(db, order.id);

          if (!row) {
            throw new NotFoundError("order", order.id);
          }

          return mapOrder(row);
        });
      },
      async getPayments(): Promise<PaymentRecord[]> {
        const rows = await getDb().payment.findMany({
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapPayment);
      },
      async getPaymentByReference(
        reference: string,
      ): Promise<PaymentRecord | null> {
        const row = await getDb().payment.findUnique({ where: { reference } });
        return row ? mapPayment(row) : null;
      },
      async createPayment(payment: PaymentRecord): Promise<PaymentRecord> {
        return write(async (db) => {
          assertPositive("payment", "amountKobo", payment.amountKobo);
          const order = await db.order.findUnique({
            where: { id: payment.orderId },
            select: { realm: true },
          });

          if (await db.payment.findUnique({ where: { id: payment.id } })) {
            throw new UniqueConflictError("payment", "id", payment.id);
          }

          if (
            await db.payment.findUnique({
              where: { reference: payment.reference },
            })
          ) {
            throw new UniqueConflictError(
              "payment",
              "reference",
              payment.reference,
            );
          }

          const row = await db.payment.create({
            data: {
              id: payment.id,
              orderId: payment.orderId,
              milestoneId: payment.milestoneId,
              type: payment.type,
              amountKobo: toKobo(
                payment.amountKobo,
                "payment",
                "amountKobo",
              ),
              currency: payment.currency,
              status: payment.status,
              reference: payment.reference,
              eventId: payment.eventId,
              idempotencyKey: payment.idempotencyKey,
              simulated: true,
              realm: order?.realm ?? "demo",
              createdAt: payment.createdAt,
            },
          });

          return mapPayment(row);
        });
      },
      async updatePayment(payment: PaymentRecord): Promise<PaymentRecord> {
        return write(async (db) => {
          assertPositive("payment", "amountKobo", payment.amountKobo);
          const current = await db.payment.findUnique({
            where: { id: payment.id },
          });

          if (!current) {
            throw new NotFoundError("payment", payment.id);
          }

          const row = await db.payment.update({
            where: { id: payment.id },
            data: {
              orderId: payment.orderId,
              milestoneId: payment.milestoneId,
              type: payment.type,
              amountKobo: toKobo(
                payment.amountKobo,
                "payment",
                "amountKobo",
              ),
              currency: payment.currency,
              status: payment.status,
              reference: payment.reference,
              eventId: payment.eventId,
              idempotencyKey: payment.idempotencyKey,
              createdAt: payment.createdAt,
            },
          });

          return mapPayment(row);
        });
      },
      async getLedgerEntries(): Promise<PaymentLedgerEntry[]> {
        const rows = await getDb().ledgerEntry.findMany({
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapLedgerEntry);
      },
      async appendLedgerEntry(
        entry: PaymentLedgerEntry,
      ): Promise<LedgerAppendResult> {
        return write(async (db) => {
          assertPositive("ledger entry", "amountKobo", entry.amountKobo);
          const existing = await db.ledgerEntry.findUnique({
            where: { idempotencyKey: entry.idempotencyKey },
          });

          if (existing) {
            const same =
              existing.paymentReference === entry.paymentReference &&
              existing.orderId === entry.orderId &&
              existing.milestoneId === entry.milestoneId &&
              existing.type === entry.type &&
              existing.amountKobo === toKobo(
                entry.amountKobo,
                "ledger entry",
                "amountKobo",
              );

            if (!same) {
              throw new UniqueConflictError(
                "ledger entry",
                "idempotencyKey",
                entry.idempotencyKey,
              );
            }

            return { entry: mapLedgerEntry(existing), appended: false };
          }

          try {
            const row = await db.ledgerEntry.create({
              data: {
                id: entry.id,
                paymentReference: entry.paymentReference,
                orderId: entry.orderId,
                milestoneId: entry.milestoneId,
                type: entry.type,
                amountKobo: toKobo(
                  entry.amountKobo,
                  "ledger entry",
                  "amountKobo",
                ),
                idempotencyKey: entry.idempotencyKey,
                createdAt: entry.createdAt,
              },
            });

            return { entry: mapLedgerEntry(row), appended: true };
          } catch (error) {
            if (isUniqueError(error)) {
              throw new UniqueConflictError(
                "ledger entry",
                "idempotencyKey",
                entry.idempotencyKey,
              );
            }

            throw error;
          }
        });
      },
      async getEvidenceByOrderId(orderId: string): Promise<EvidenceItem[]> {
        const rows = await getDb().evidence.findMany({
          where: { orderId },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapEvidence);
      },
      async getEvidenceByMilestoneId(
        milestoneId: string,
      ): Promise<EvidenceItem[]> {
        const rows = await getDb().evidence.findMany({
          where: { milestoneId },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapEvidence);
      },
      async createEvidence(evidence: EvidenceItem): Promise<EvidenceItem> {
        return write(async (db) => {
          if (await db.evidence.findUnique({ where: { id: evidence.id } })) {
            throw new UniqueConflictError("evidence", "id", evidence.id);
          }

          const row = await db.evidence.create({ data: evidence });
          return mapEvidence(row);
        });
      },
      async getDisputes(): Promise<Dispute[]> {
        const rows = await getDb().dispute.findMany({
          include: disputeInclude,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapDispute);
      },
      async getDispute(id: string): Promise<Dispute | null> {
        const row = await readDispute(getDb(), id);
        return row ? mapDispute(row) : null;
      },
      async getDisputesByOrderId(orderId: string): Promise<Dispute[]> {
        const rows = await getDb().dispute.findMany({
          where: { orderId },
          include: disputeInclude,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapDispute);
      },
      async createDispute(dispute: Dispute): Promise<Dispute> {
        return write(async (db) => {
          assertNonNegative(
            "dispute",
            "heldAtOpeningKobo",
            dispute.heldAtOpeningKobo,
          );
          const order = await db.order.findUnique({
            where: { id: dispute.orderId },
            select: { realm: true },
          });

          if (await db.dispute.findUnique({ where: { id: dispute.id } })) {
            throw new UniqueConflictError("dispute", "id", dispute.id);
          }

          try {
            const row = await db.dispute.create({
              data: disputeCreateData(dispute, order?.realm ?? "demo"),
              include: disputeInclude,
            });

            return mapDispute(row);
          } catch (error) {
            if (isUniqueError(error)) {
              throw new ConstraintViolationError(
                "dispute",
                "an open dispute already exists for this order",
              );
            }

            throw error;
          }
        });
      },
      async updateDispute(
        dispute: Dispute,
        expectedVersion: number,
      ): Promise<Dispute> {
        return write(async (db) => {
          assertNonNegative(
            "dispute",
            "heldAtOpeningKobo",
            dispute.heldAtOpeningKobo,
          );
          const updated = await db.dispute.updateMany({
            where: { id: dispute.id, version: expectedVersion },
            data: {
              orderId: dispute.orderId,
              milestoneId: dispute.milestoneId,
              raisedBy: dispute.raisedBy,
              assignedReviewerId: dispute.assignedReviewerId,
              reasonCategory: dispute.reasonCategory,
              description: dispute.description,
              status: dispute.status,
              responseDeadlineAt: dispute.responseDeadlineAt,
              heldAtOpeningKobo: toKobo(
                dispute.heldAtOpeningKobo,
                "dispute",
                "heldAtOpeningKobo",
              ),
              outcome: dispute.outcome,
              version: expectedVersion + 1,
              createdAt: dispute.createdAt,
              updatedAt: dispute.updatedAt,
              resolvedAt: dispute.resolvedAt,
            },
          });

          if (updated.count === 0) {
            const current = await db.dispute.findUnique({
              where: { id: dispute.id },
            });

            if (!current) {
              throw new NotFoundError("dispute", dispute.id);
            }

            throw new VersionConflictError(
              "dispute",
              dispute.id,
              expectedVersion,
              current.version,
            );
          }

          const existingEvidence = await db.disputeEvidence.findMany({
            where: { id: { in: dispute.evidence.map((item) => item.id) } },
            select: { id: true },
          });
          const knownEvidence = new Set(
            existingEvidence.map((item) => item.id),
          );
          const missingEvidence = dispute.evidence.filter(
            (item) => !knownEvidence.has(item.id),
          );

          if (missingEvidence.length > 0) {
            await db.disputeEvidence.createMany({
              data: missingEvidence.map((item) => ({
                id: item.id,
                disputeId: dispute.id,
                orderId: item.orderId,
                milestoneId: item.milestoneId,
                submittedBy: item.submittedBy,
                submittedByRole: item.submittedByRole,
                description: item.description,
                url: item.url,
                isClaim: item.isClaim,
                createdAt: item.createdAt,
              })),
            });
          }

          if (dispute.decision) {
            const decision = decisionCreateData(dispute.decision);
            await db.disputeDecision.upsert({
              where: { disputeId: dispute.id },
              create: { ...decision, disputeId: dispute.id },
              update: decision,
            });
          } else {
            await db.disputeDecision.deleteMany({
              where: { disputeId: dispute.id },
            });
          }

          if (dispute.pendingDecision) {
            const pending = dispute.pendingDecision;
            const currentAttempt = await db.disputeDecisionAttempt.findUnique({
              where: { disputeId: dispute.id },
            });
            const legs = legCreateData({
              ...pending,
              id: disputeAttemptId(dispute.id),
              disputeId: dispute.id,
              completedAt: null,
            });

            if (currentAttempt) {
              await db.disputeDecisionAttempt.update({
                where: { id: currentAttempt.id },
                data: {
                  outcome: pending.outcome,
                  amountKobo: toKobo(
                    pending.amountKobo,
                    "dispute decision attempt",
                    "amountKobo",
                  ),
                  releaseKobo: toNullableKobo(
                    pending.releaseKobo,
                    "dispute decision attempt",
                    "releaseKobo",
                  ),
                  refundKobo: toNullableKobo(
                    pending.refundKobo,
                    "dispute decision attempt",
                    "refundKobo",
                  ),
                  explanation: pending.explanation,
                  reviewerId: pending.reviewerId,
                  startedAt: pending.startedAt,
                },
              });
              await db.disputeDecisionLeg.deleteMany({
                where: { attemptId: currentAttempt.id },
              });
              if (legs.length > 0) {
                await db.disputeDecisionLeg.createMany({
                  data: legs.map((leg) => ({
                    ...leg,
                    attemptId: currentAttempt.id,
                  })),
                });
              }
            } else {
              await db.disputeDecisionAttempt.create({
                data: {
                  id: disputeAttemptId(dispute.id),
                  disputeId: dispute.id,
                  outcome: pending.outcome,
                  amountKobo: toKobo(
                    pending.amountKobo,
                    "dispute decision attempt",
                    "amountKobo",
                  ),
                  releaseKobo: toNullableKobo(
                    pending.releaseKobo,
                    "dispute decision attempt",
                    "releaseKobo",
                  ),
                  refundKobo: toNullableKobo(
                    pending.refundKobo,
                    "dispute decision attempt",
                    "refundKobo",
                  ),
                  explanation: pending.explanation,
                  reviewerId: pending.reviewerId,
                  startedAt: pending.startedAt,
                  completedAt: null,
                  legs: { create: legs },
                },
              });
            }
          } else {
            await db.disputeDecisionAttempt.deleteMany({
              where: { disputeId: dispute.id },
            });
          }

          const row = await readDispute(db, dispute.id);

          if (!row) {
            throw new NotFoundError("dispute", dispute.id);
          }

          return mapDispute(row);
        });
      },
      async getDisputeDecisionAttempt(
        disputeId: string,
      ): Promise<DisputeDecisionAttempt | null> {
        const row = await getDb().disputeDecisionAttempt.findUnique({
          where: { disputeId },
          include: attemptInclude,
        });
        return row ? mapAttempt(row) : null;
      },
      async createDisputeDecisionAttempt(
        attempt: DisputeDecisionAttempt,
      ): Promise<DisputeDecisionAttempt> {
        return write(async (db) => {
          if (
            await db.disputeDecisionAttempt.findUnique({
              where: { disputeId: attempt.disputeId },
            })
          ) {
            throw new UniqueConflictError(
              "dispute decision attempt",
              "disputeId",
              attempt.disputeId,
            );
          }

          const row = await db.disputeDecisionAttempt.create({
            data: attemptCreateData(attempt),
            include: attemptInclude,
          });

          return mapAttempt(row);
        });
      },
      async markDisputeDecisionLegDone(
        disputeId: string,
        kind: DisputeDecisionLegKind,
      ): Promise<DisputeDecisionAttempt> {
        return write(async (db) => {
          const attempt = await readAttempt(db, disputeId);
          const leg = attempt.legs.find((item) => item.kind === kind);

          if (!leg) {
            throw new ConstraintViolationError(
              "dispute decision attempt",
              `attempt has no ${kind} leg`,
            );
          }

          await db.disputeDecisionLeg.update({
            where: { attemptId_kind: { attemptId: attempt.id, kind } },
            data: { done: true },
          });

          return mapAttempt(await readAttempt(db, disputeId));
        });
      },
      async completeDisputeDecisionAttempt(
        disputeId: string,
      ): Promise<DisputeDecisionAttempt> {
        return write(async (db) => {
          const attempt = await readAttempt(db, disputeId);

          if (attempt.completedAt === null) {
            await db.disputeDecisionAttempt.update({
              where: { id: attempt.id },
              data: { completedAt: new Date().toISOString() },
            });
          }

          return mapAttempt(await readAttempt(db, disputeId));
        });
      },
      async clearDisputeDecisionAttempt(disputeId: string): Promise<void> {
        return write(async (db) => {
          await db.disputeDecisionAttempt.deleteMany({ where: { disputeId } });
        });
      },
      async getSellerTrustEvents(): Promise<SellerTrustEvent[]> {
        const rows = await getDb().sellerTrustEvent.findMany({
          orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapTrustEvent);
      },
      async getSellerTrustEventsBySellerId(
        sellerId: string,
      ): Promise<SellerTrustEvent[]> {
        const rows = await getDb().sellerTrustEvent.findMany({
          where: { sellerId },
          orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
        });
        return rows.map(mapTrustEvent);
      },
      async appendSellerTrustEvent(
        event: SellerTrustEvent,
      ): Promise<TrustEventAppendResult> {
        return write(async (db) => {
          const existing = await db.sellerTrustEvent.findUnique({
            where: { sourceKey: event.sourceKey },
          });

          if (existing) {
            const mapped = mapTrustEvent(existing);

            if (sameTrustEventData(mapped, event)) {
              return { event: mapped, appended: false };
            }

            throw new UniqueConflictError(
              "seller trust event",
              "sourceKey",
              event.sourceKey,
            );
          }

          const expected = await expectedSellerTrustEvent(db, event);

          if (!sameTrustEventData(expected, event)) {
            throw new ConstraintViolationError(
              "seller trust event",
              "the event does not match the recorded order outcome",
            );
          }

          try {
            const row = await db.sellerTrustEvent.create({
              data: {
                id: event.id,
                sourceKey: event.sourceKey,
                sellerId: event.sellerId,
                orderId: event.orderId,
                kind: event.kind,
                occurredAt: event.occurredAt,
                recordedAt: event.recordedAt,
                note: event.note,
                timing: event.kind === "completed" ? event.timing : null,
                deadlineDate:
                  event.kind === "completed" ? event.deadlineDate : null,
                deliveredDate:
                  event.kind === "completed" ? event.deliveredDate : null,
                completedDate:
                  event.kind === "completed" ? event.completedDate : null,
                orderValueKobo:
                  event.kind === "completed"
                    ? toKobo(
                        event.orderValueKobo,
                        "seller trust event",
                        "orderValueKobo",
                      )
                    : null,
                cancelledBy:
                  event.kind === "cancelled" ? event.cancelledBy : null,
                fromStatus:
                  event.kind === "cancelled" ? event.fromStatus : null,
                disputeId: event.kind === "dispute" ? event.disputeId : null,
                outcome: event.kind === "dispute" ? event.outcome : null,
              },
            });

            return { event: mapTrustEvent(row), appended: true };
          } catch (error) {
            if (!isUniqueError(error)) {
              throw error;
            }

            const raced = await db.sellerTrustEvent.findUnique({
              where: { sourceKey: event.sourceKey },
            });

            if (raced) {
              const mapped = mapTrustEvent(raced);

              if (sameTrustEventData(mapped, event)) {
                return { event: mapped, appended: false };
              }
            }

            throw new UniqueConflictError(
              "seller trust event",
              raced ? "sourceKey" : "id",
              raced ? event.sourceKey : event.id,
            );
          }
        });
      },
      async getVerifications(): Promise<SellerVerification[]> {
        const rows = await getDb().sellerVerification.findMany({
          include: { checks: { orderBy: { id: "asc" } } },
          orderBy: { businessId: "asc" },
        });
        return (rows as VerificationRow[]).map(mapVerification);
      },
      async getVerificationByBusinessId(
        businessId: string,
      ): Promise<SellerVerification | null> {
        const row = await getDb().sellerVerification.findUnique({
          where: { businessId },
          include: { checks: { orderBy: { id: "asc" } } },
        });
        return row ? mapVerification(row as VerificationRow) : null;
      },
      async createSession(session: SessionRecord): Promise<SessionRecord> {
        return write(async (db) => {
          const row = await db.session.create({
            data: {
              id: session.id,
              userId: session.userId,
              realm: session.realm,
              tokenHash: session.tokenHash,
              createdAt: session.createdAt,
              expiresAt: session.expiresAt,
            },
          });

          return {
            id: row.id,
            userId: row.userId,
            realm: row.realm as SessionRecord["realm"],
            tokenHash: row.tokenHash,
            createdAt: row.createdAt,
            expiresAt: row.expiresAt,
          };
        });
      },
      async getSessionByTokenHash(tokenHash: string) {
        const row = await getDb().session.findUnique({
          where: { tokenHash },
          include: { user: true },
        });

        if (!row) {
          return null;
        }

        return {
          session: {
            id: row.id,
            userId: row.userId,
            realm: row.realm as SessionRecord["realm"],
            tokenHash: row.tokenHash,
            createdAt: row.createdAt,
            expiresAt: row.expiresAt,
          },
          user: mapUser(row.user),
        };
      },
      async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
        await write((db) => db.session.deleteMany({ where: { tokenHash } }));
      },
      async deleteExpiredSessions(now: string): Promise<number> {
        return write(async (db) => {
          const result = await db.session.deleteMany({
            where: { expiresAt: { lte: now } },
          });

          return result.count;
        });
      },
      async deleteExpiredSessionsForUser(
        userId: string,
        now: string,
      ): Promise<number> {
        return write(async (db) => {
          const result = await db.session.deleteMany({
            where: { userId, expiresAt: { lte: now } },
          });

          return result.count;
        });
      },
      async getReconcileSnapshot(): Promise<ReconcileSnapshot> {
        const db = getDb();
        const [orders, payments, ledgerEntries, disputes, sellerTrustEvents, decisionAttempts] =
          await Promise.all([
            db.order.findMany({ include: orderInclude }),
            db.payment.findMany(),
            db.ledgerEntry.findMany(),
            db.dispute.findMany({ include: disputeInclude }),
            db.sellerTrustEvent.findMany(),
            db.disputeDecisionAttempt.findMany({ include: attemptInclude }),
          ]);

        return {
          orders: orders.map(mapOrder),
          payments: payments.map(mapPayment),
          ledgerEntries: ledgerEntries.map(mapLedgerEntry),
          disputes: disputes.map(mapDispute),
          sellerTrustEvents: sellerTrustEvents.map(mapTrustEvent),
          decisionAttempts: decisionAttempts.map(mapAttempt),
        };
      },
    };
  }

  const outerClient = makeClient(() => client as unknown as Db, false);

  return {
    ...outerClient,
    async transaction<T>(
      work: (tx: RepositoryClient) => Promise<T>,
    ): Promise<T> {
      if (transactionContext.getStore()) {
        throw new NestedTransactionError();
      }

      return runExclusive(() =>
        withSqliteBusyRetry(() =>
          transactionContext.run(true, () =>
            client.$transaction((tx) => work(makeClient(() => tx, true))),
          ),
        ),
      );
    },
    async reset(nextSeedNow: string): Promise<void> {
      await client.$disconnect();
      removeDatabase(absolutePath);
      if (templatePath) {
        copyPrismaDatabase(templatePath, absolutePath);
      } else {
        applyMigrations(absolutePath);
      }
      client = createPrismaClient(absolutePath);
      await configurePrismaClient(client);
      if (!templatePath) {
        await seedPrisma(client, buildSeedData(nextSeedNow));
      }
    },
    async resetDemoRealm(nextSeedNow: string): Promise<void> {
      await runExclusive(() =>
        withSqliteBusyRetry(() =>
          client.$transaction(async (tx) => {
            const orders = await tx.order.findMany({
              where: { realm: "demo" },
              select: { id: true },
            });
            const orderIds = orders.map((order) => order.id);
            const disputes = await tx.dispute.findMany({
              where: { orderId: { in: orderIds } },
              select: { id: true },
            });
            const disputeIds = disputes.map((dispute) => dispute.id);
            const payments = await tx.payment.findMany({
              where: { orderId: { in: orderIds } },
              select: { reference: true },
            });
            const paymentReferences = payments.map(
              (payment) => payment.reference,
            );
            const businesses = await tx.business.findMany({
              where: { realm: "demo" },
              select: { id: true },
            });
            const businessIds = businesses.map((business) => business.id);

            await tx.processedPaymentEvent.deleteMany({
              where: { paymentReference: { in: paymentReferences } },
            });
            await tx.sellerTrustEvent.deleteMany({
              where: { orderId: { in: orderIds } },
            });
            await tx.disputeDecisionAttempt.deleteMany({
              where: { disputeId: { in: disputeIds } },
            });
            await tx.disputeDecision.deleteMany({
              where: { disputeId: { in: disputeIds } },
            });
            await tx.disputeEvidence.deleteMany({
              where: { disputeId: { in: disputeIds } },
            });
            await tx.dispute.deleteMany({
              where: { id: { in: disputeIds } },
            });
            await tx.ledgerEntry.deleteMany({
              where: { orderId: { in: orderIds } },
            });
            await tx.payment.deleteMany({
              where: { orderId: { in: orderIds } },
            });
            await tx.evidence.deleteMany({
              where: { orderId: { in: orderIds } },
            });
            await tx.auditLogEntry.deleteMany({
              where: { orderId: { in: orderIds } },
            });
            await tx.orderAgreement.deleteMany({
              where: { orderId: { in: orderIds } },
            });
            await tx.order.deleteMany({
              where: { id: { in: orderIds } },
            });
            // Order ids are reused after a reset, so a leftover inquiry could
            // link to someone else's order.
            await tx.inquiryMessage.deleteMany({
              where: { inquiry: { realm: "demo" } },
            });
            await tx.inquiry.deleteMany({ where: { realm: "demo" } });
            await tx.sellerVerification.deleteMany({
              where: { businessId: { in: businessIds } },
            });

            await seedDemoContent(tx, buildSeedData(nextSeedNow));
          }),
        ),
      );
    },
    async close(): Promise<void> {
      await client.$disconnect();
    },
  };
}

const repositoryMethodNames = [
  "getUsers",
  "getUser",
  "getUserByEmail",
  "getAuthUserByEmail",
  "getAuthUserById",
  "createUser",
  "setUserBusinessId",
  "setUserPasswordHash",
  "getBusinesses",
  "getBusiness",
  "createBusiness",
  "getOrders",
  "getOrder",
  "createOrder",
  "updateOrder",
  "getPayments",
  "getPaymentByReference",
  "createPayment",
  "updatePayment",
  "getLedgerEntries",
  "appendLedgerEntry",
  "getEvidenceByOrderId",
  "getEvidenceByMilestoneId",
  "createEvidence",
  "getDisputes",
  "getDispute",
  "getDisputesByOrderId",
  "createDispute",
  "updateDispute",
  "getDisputeDecisionAttempt",
  "createDisputeDecisionAttempt",
  "markDisputeDecisionLegDone",
  "completeDisputeDecisionAttempt",
  "clearDisputeDecisionAttempt",
  "getSellerTrustEvents",
  "getSellerTrustEventsBySellerId",
  "appendSellerTrustEvent",
  "getVerifications",
  "getVerificationByBusinessId",
  "createSession",
  "getSessionByTokenHash",
  "deleteSessionByTokenHash",
  "deleteExpiredSessions",
  "deleteExpiredSessionsForUser",
  "getReconcileSnapshot",
] as const;

export function createLazyPrismaRepository(
  filePath: string,
  seedNow: string,
  templatePath?: string,
): Repository {
  let repositoryPromise: Promise<Repository> | null = null;

  function repository(): Promise<Repository> {
    repositoryPromise ??= createPrismaRepository(filePath, seedNow, templatePath);
    return repositoryPromise;
  }

  const methods: Record<string, (...args: never[]) => Promise<unknown>> = {};

  for (const name of repositoryMethodNames) {
    methods[name] = (...args: never[]) =>
      repository().then((repo) =>
        (repo[name] as (...inner: never[]) => Promise<unknown>)(...args),
      );
  }

  methods.transaction = ((work: (tx: RepositoryClient) => Promise<unknown>) =>
    repository().then((repo) => repo.transaction(work))) as never;
  methods.reset = ((nextSeedNow: string) =>
    repository().then((repo) => repo.reset(nextSeedNow))) as never;
  methods.resetDemoRealm = ((nextSeedNow: string) =>
    repository().then((repo) => repo.resetDemoRealm(nextSeedNow))) as never;
  methods.close = (() =>
    repository().then((repo) => repo.close())) as never;

  return methods as unknown as Repository;
}
