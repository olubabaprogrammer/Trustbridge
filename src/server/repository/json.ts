import {
  buildSeedData,
  readStoreData,
  writeStoreData,
  type DemoStoreData,
} from "@/server/store";
import type {
  Business,
  Dispute,
  EvidenceItem,
  Order,
  PaymentLedgerEntry,
  PaymentRecord,
  SellerTrustEvent,
  SellerVerification,
  User,
} from "@/types";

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

function clone<T>(value: T): T {
  return structuredClone(value);
}

function assertPositive(resource: string, field: string, value: number): void {
  if (!Number.isInteger(value) || value <= 0) {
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
  if (!Number.isInteger(value) || value < 0) {
    throw new ConstraintViolationError(
      resource,
      `${field} must be a non-negative integer`,
    );
  }
}

function sortByCreatedAt<T extends { createdAt: string }>(items: T[]): T[] {
  return clone(items).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function createJsonRepository(
  filePath: string,
  seedNow: string,
): Repository {
  let data = readStoreData(filePath, seedNow);
  let transactionActive = false;
  let queue: Promise<unknown> = Promise.resolve();

  function persist(): void {
    writeStoreData(filePath, data);
  }

  function runExclusive<T>(work: () => T | Promise<T>): Promise<T> {
    const next = queue.then(work, work);
    queue = next.then(
      () => undefined,
      () => undefined,
    );

    return next;
  }

  function makeClient(
    getData: () => DemoStoreData,
    txMode: boolean,
  ): RepositoryClient {
    function mutate<T>(work: (draft: DemoStoreData) => T): Promise<T> {
      if (txMode) {
        return Promise.resolve().then(() => work(getData()));
      }

      return runExclusive(() => {
        const result = work(data);
        persist();

        return result;
      });
    }

    return {
      async getUsers(): Promise<User[]> {
        return clone(getData().users);
      },
      async getBusinesses(): Promise<Business[]> {
        return clone(getData().businesses);
      },
      async getBusiness(id: string): Promise<Business | null> {
        const business = getData().businesses.find((item) => item.id === id);

        return business ? clone(business) : null;
      },
      async getOrders(): Promise<Order[]> {
        return clone(getData().orders);
      },
      async getOrder(id: string): Promise<Order | null> {
        const order = getData().orders.find((item) => item.id === id);

        return order ? clone(order) : null;
      },
      async createOrder(order: Order): Promise<Order> {
        return mutate((draft) => {
          assertPositive("order", "totalAmountKobo", order.totalAmountKobo);

          if (draft.orders.some((item) => item.id === order.id)) {
            throw new UniqueConflictError("order", "id", order.id);
          }

          const saved = clone({ ...order, version: 1 });
          draft.orders.push(saved);

          return clone(saved);
        });
      },
      async updateOrder(order: Order, expectedVersion: number): Promise<Order> {
        return mutate((draft) => {
          assertPositive("order", "totalAmountKobo", order.totalAmountKobo);
          const index = draft.orders.findIndex((item) => item.id === order.id);

          if (index === -1) {
            throw new NotFoundError("order", order.id);
          }

          const current = draft.orders[index];

          if (current.version !== expectedVersion) {
            throw new VersionConflictError(
              "order",
              order.id,
              expectedVersion,
              current.version,
            );
          }

          const saved = clone({ ...order, version: expectedVersion + 1 });
          draft.orders[index] = saved;

          return clone(saved);
        });
      },
      async getPayments(): Promise<PaymentRecord[]> {
        return clone(getData().payments);
      },
      async getPaymentByReference(
        reference: string,
      ): Promise<PaymentRecord | null> {
        const payment = getData().payments.find(
          (item) => item.reference === reference,
        );

        return payment ? clone(payment) : null;
      },
      async createPayment(payment: PaymentRecord): Promise<PaymentRecord> {
        return mutate((draft) => {
          assertPositive("payment", "amountKobo", payment.amountKobo);

          if (
            draft.payments.some(
              (item) =>
                item.id === payment.id ||
                item.reference === payment.reference,
            )
          ) {
            throw new UniqueConflictError(
              "payment",
              "reference",
              payment.reference,
            );
          }

          const saved = clone(payment);
          draft.payments.push(saved);

          return clone(saved);
        });
      },
      async updatePayment(payment: PaymentRecord): Promise<PaymentRecord> {
        return mutate((draft) => {
          const index = draft.payments.findIndex(
            (item) => item.id === payment.id,
          );

          if (index === -1) {
            throw new NotFoundError("payment", payment.id);
          }

          const saved = clone(payment);
          draft.payments[index] = saved;

          return clone(saved);
        });
      },
      async getLedgerEntries(): Promise<PaymentLedgerEntry[]> {
        return clone(getData().ledger);
      },
      async appendLedgerEntry(
        entry: PaymentLedgerEntry,
      ): Promise<LedgerAppendResult> {
        return mutate((draft) => {
          assertPositive("ledger entry", "amountKobo", entry.amountKobo);
          const existing = draft.ledger.find(
            (item) => item.idempotencyKey === entry.idempotencyKey,
          );

          if (existing) {
            const same =
              existing.id === entry.id &&
              existing.paymentReference === entry.paymentReference &&
              existing.orderId === entry.orderId &&
              existing.milestoneId === entry.milestoneId &&
              existing.type === entry.type &&
              existing.amountKobo === entry.amountKobo;

            if (!same) {
              throw new UniqueConflictError(
                "ledger entry",
                "idempotencyKey",
                entry.idempotencyKey,
              );
            }

            return { entry: clone(existing), appended: false };
          }

          const saved = clone(entry);
          draft.ledger.push(saved);

          return { entry: clone(saved), appended: true };
        });
      },
      async getEvidenceByOrderId(orderId: string): Promise<EvidenceItem[]> {
        return sortByCreatedAt(
          getData().evidence.filter((item) => item.orderId === orderId),
        );
      },
      async getEvidenceByMilestoneId(
        milestoneId: string,
      ): Promise<EvidenceItem[]> {
        return sortByCreatedAt(
          getData().evidence.filter(
            (item) => item.milestoneId === milestoneId,
          ),
        );
      },
      async createEvidence(evidence: EvidenceItem): Promise<EvidenceItem> {
        return mutate((draft) => {
          if (draft.evidence.some((item) => item.id === evidence.id)) {
            throw new UniqueConflictError("evidence", "id", evidence.id);
          }

          const saved = clone(evidence);
          draft.evidence.push(saved);

          return clone(saved);
        });
      },
      async getDisputes(): Promise<Dispute[]> {
        return clone(getData().disputes);
      },
      async getDispute(id: string): Promise<Dispute | null> {
        const dispute = getData().disputes.find((item) => item.id === id);

        return dispute ? clone(dispute) : null;
      },
      async getDisputesByOrderId(orderId: string): Promise<Dispute[]> {
        return sortByCreatedAt(
          getData().disputes.filter((item) => item.orderId === orderId),
        );
      },
      async createDispute(dispute: Dispute): Promise<Dispute> {
        return mutate((draft) => {
          assertNonNegative(
            "dispute",
            "heldAtOpeningKobo",
            dispute.heldAtOpeningKobo,
          );

          if (draft.disputes.some((item) => item.id === dispute.id)) {
            throw new UniqueConflictError("dispute", "id", dispute.id);
          }

          const saved = clone({ ...dispute, version: 1 });
          draft.disputes.push(saved);

          return clone(saved);
        });
      },
      async updateDispute(
        dispute: Dispute,
        expectedVersion: number,
      ): Promise<Dispute> {
        return mutate((draft) => {
          assertNonNegative(
            "dispute",
            "heldAtOpeningKobo",
            dispute.heldAtOpeningKobo,
          );
          const index = draft.disputes.findIndex(
            (item) => item.id === dispute.id,
          );

          if (index === -1) {
            throw new NotFoundError("dispute", dispute.id);
          }

          const current = draft.disputes[index];

          if (current.version !== expectedVersion) {
            throw new VersionConflictError(
              "dispute",
              dispute.id,
              expectedVersion,
              current.version,
            );
          }

          const saved = clone({ ...dispute, version: expectedVersion + 1 });
          draft.disputes[index] = saved;

          return clone(saved);
        });
      },
      async getDisputeDecisionAttempt(
        disputeId: string,
      ): Promise<DisputeDecisionAttempt | null> {
        const attempt = getData().decisionAttempts.find(
          (item) => item.disputeId === disputeId,
        );

        return attempt ? clone(attempt) : null;
      },
      async createDisputeDecisionAttempt(
        attempt: DisputeDecisionAttempt,
      ): Promise<DisputeDecisionAttempt> {
        return mutate((draft) => {
          if (
            draft.decisionAttempts.some(
              (item) => item.disputeId === attempt.disputeId,
            )
          ) {
            throw new UniqueConflictError(
              "dispute decision attempt",
              "disputeId",
              attempt.disputeId,
            );
          }

          const saved = clone(attempt);
          draft.decisionAttempts.push(saved);

          return clone(saved);
        });
      },
      async markDisputeDecisionLegDone(
        disputeId: string,
        kind: DisputeDecisionLegKind,
      ): Promise<DisputeDecisionAttempt> {
        return mutate((draft) => {
          const attempt = draft.decisionAttempts.find(
            (item) => item.disputeId === disputeId,
          );

          if (!attempt) {
            throw new NotFoundError("dispute decision attempt", disputeId);
          }

          const leg =
            kind === "release" ? attempt.releaseLeg : attempt.refundLeg;

          if (!leg) {
            throw new ConstraintViolationError(
              "dispute decision attempt",
              `attempt has no ${kind} leg`,
            );
          }

          leg.done = true;

          return clone(attempt);
        });
      },
      async completeDisputeDecisionAttempt(
        disputeId: string,
      ): Promise<DisputeDecisionAttempt> {
        return mutate((draft) => {
          const attempt = draft.decisionAttempts.find(
            (item) => item.disputeId === disputeId,
          );

          if (!attempt) {
            throw new NotFoundError("dispute decision attempt", disputeId);
          }

          attempt.completedAt ??= new Date().toISOString();

          return clone(attempt);
        });
      },
      async clearDisputeDecisionAttempt(disputeId: string): Promise<void> {
        return mutate((draft) => {
          draft.decisionAttempts = draft.decisionAttempts.filter(
            (item) => item.disputeId !== disputeId,
          );
        });
      },
      async getSellerTrustEvents(): Promise<SellerTrustEvent[]> {
        return clone(getData().performanceEvents);
      },
      async getSellerTrustEventsBySellerId(
        sellerId: string,
      ): Promise<SellerTrustEvent[]> {
        return clone(
          getData()
            .performanceEvents.filter((item) => item.sellerId === sellerId)
            .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)),
        );
      },
      async appendSellerTrustEvent(
        event: SellerTrustEvent,
      ): Promise<TrustEventAppendResult> {
        return mutate((draft) => {
          const existing = draft.performanceEvents.find(
            (item) => item.sourceKey === event.sourceKey,
          );

          if (existing) {
            return { event: clone(existing), appended: false };
          }

          const saved = clone(event);
          draft.performanceEvents.push(saved);

          return { event: clone(saved), appended: true };
        });
      },
      async getVerifications(): Promise<SellerVerification[]> {
        return clone(getData().verifications);
      },
      async getVerificationByBusinessId(
        businessId: string,
      ): Promise<SellerVerification | null> {
        const verification = getData().verifications.find(
          (item) => item.businessId === businessId,
        );

        return verification ? clone(verification) : null;
      },
      async getReconcileSnapshot(): Promise<ReconcileSnapshot> {
        const snapshot = getData();

        return {
          orders: clone(snapshot.orders),
          payments: clone(snapshot.payments),
          ledgerEntries: clone(snapshot.ledger),
          disputes: clone(snapshot.disputes),
          sellerTrustEvents: clone(snapshot.performanceEvents),
          decisionAttempts: clone(snapshot.decisionAttempts),
        };
      },
    };
  }

  const client = makeClient(() => data, false);

  return {
    ...client,
    async transaction<T>(
      work: (tx: RepositoryClient) => Promise<T>,
    ): Promise<T> {
      if (transactionActive) {
        throw new NestedTransactionError();
      }

      return runExclusive(async () => {
        if (transactionActive) {
          throw new NestedTransactionError();
        }

        transactionActive = true;
        const snapshot = clone(data);

        try {
          const result = await work(makeClient(() => snapshot, true));
          data = snapshot;
          persist();

          return result;
        } finally {
          transactionActive = false;
        }
      });
    },
    async reset(nextSeedNow: string): Promise<void> {
      await runExclusive(() => {
        data = buildSeedData(nextSeedNow);
        persist();
      });
    },
    async close(): Promise<void> {
      return;
    },
  };
}
