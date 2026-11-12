import type { PrismaClient } from "@prisma/client";

import type { DemoStoreData } from "../seedData";
import {
  attemptCreateData,
  disputeCreateData,
  orderCreateData,
} from "./data";
import { toKobo } from "./mappers";

export async function seedPrisma(
  client: PrismaClient,
  data: DemoStoreData,
): Promise<void> {
  await client.$transaction(async (tx) => {
    await tx.user.createMany({
      data: data.users.map((user) => ({
        ...user,
        businessId: null,
        passwordHash: null,
      })),
    });
    await tx.business.createMany({
      data: data.businesses.map((business) => ({
        ...business,
        realm: "demo",
      })),
    });

    for (const user of data.users) {
      if (user.businessId) {
        await tx.user.update({
          where: { id: user.id },
          data: { businessId: user.businessId },
        });
      }
    }

    for (const order of data.orders) {
      await tx.order.create({
        data: { ...orderCreateData(order), version: order.version },
      });
    }

    await tx.payment.createMany({
      data: data.payments.map((payment) => ({
        id: payment.id,
        orderId: payment.orderId,
        milestoneId: payment.milestoneId,
        type: payment.type,
        amountKobo: toKobo(payment.amountKobo, "payment", "amountKobo"),
        currency: payment.currency,
        status: payment.status,
        reference: payment.reference,
        eventId: payment.eventId,
        idempotencyKey: payment.idempotencyKey,
        simulated: true,
        realm: "demo",
        createdAt: payment.createdAt,
      })),
    });

    await tx.ledgerEntry.createMany({
      data: data.ledger.map((entry) => ({
        id: entry.id,
        paymentReference: entry.paymentReference,
        orderId: entry.orderId,
        milestoneId: entry.milestoneId,
        type: entry.type,
        amountKobo: toKobo(entry.amountKobo, "ledger entry", "amountKobo"),
        idempotencyKey: entry.idempotencyKey,
        createdAt: entry.createdAt,
      })),
    });

    await tx.evidence.createMany({ data: data.evidence });

    for (const dispute of data.disputes) {
      await tx.dispute.create({
        data: {
          ...disputeCreateData(dispute, "demo"),
          version: dispute.version,
        },
      });
    }

    for (const attempt of data.decisionAttempts) {
      await tx.disputeDecisionAttempt.create({
        data: attemptCreateData(attempt),
      });
    }

    for (const verification of data.verifications) {
      await tx.sellerVerification.create({
        data: {
          businessId: verification.businessId,
          checks: {
            create: verification.checks.map((check) => ({
              name: check.name,
              status: check.status,
              checkedAt: check.checkedAt,
              explanation: check.explanation,
            })),
          },
        },
      });
    }

    await tx.sellerTrustEvent.createMany({
      data: data.performanceEvents.map((event) => ({
        id: event.id,
        sourceKey: event.sourceKey,
        sellerId: event.sellerId,
        orderId: event.orderId,
        kind: event.kind,
        occurredAt: event.occurredAt,
        recordedAt: event.recordedAt,
        note: event.note,
        timing: event.kind === "completed" ? event.timing : null,
        deadlineDate: event.kind === "completed" ? event.deadlineDate : null,
        deliveredDate: event.kind === "completed" ? event.deliveredDate : null,
        completedDate: event.kind === "completed" ? event.completedDate : null,
        orderValueKobo:
          event.kind === "completed"
            ? toKobo(
                event.orderValueKobo,
                "seller trust event",
                "orderValueKobo",
              )
            : null,
        cancelledBy: event.kind === "cancelled" ? event.cancelledBy : null,
        fromStatus: event.kind === "cancelled" ? event.fromStatus : null,
        disputeId: event.kind === "dispute" ? event.disputeId : null,
        outcome: event.kind === "dispute" ? event.outcome : null,
      })),
    });
  });
}
