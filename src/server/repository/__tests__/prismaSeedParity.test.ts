import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { computeSellerTrustStats } from "@/server/sellerTrustStats";
import { summarizeLedgerEntries } from "@/server/payments/ledger";
import type {
  Business,
  SellerTrustEvent,
  SellerVerification,
  User,
} from "@/types";
import { createPrismaRepository } from "../prisma";
import { readSchemaSql } from "../prisma/schema";
import { prismaTestTemplatePath } from "../prisma/templates";
import { buildSeedData, type DemoStoreData } from "../seedData";
import type { Repository } from "../types";

const SEED_NOW = "2026-11-06T12:00:00.000Z";
const tempDirs: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-parity-"));
  tempDirs.push(dir);
  return dir;
}

function expectedSnapshot(data: DemoStoreData) {
  return {
    counts: {
      users: data.users.length,
      businesses: data.businesses.length,
      orders: data.orders.length,
      payments: data.payments.length,
      ledgerEntries: data.ledger.length,
      disputes: data.disputes.length,
      trustEvents: data.performanceEvents.length,
      verifications: data.verifications.length,
      decisionAttempts: data.decisionAttempts.length,
    },
    balances: data.orders
      .map((order) => ({
        orderId: order.id,
        ...summarizeLedgerEntries(
          data.ledger.filter((entry) => entry.orderId === order.id),
        ),
      }))
      .sort((a, b) => a.orderId.localeCompare(b.orderId)),
    paymentTotals: data.payments
      .map((payment) => ({
        id: payment.id,
        status: payment.status,
        type: payment.type,
        amountKobo: payment.amountKobo,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    profileNumbers: sellerProfileNumbers(
      data.users,
      data.businesses,
      data.verifications,
      data.performanceEvents,
    ),
  };
}

function sellerProfileNumbers(
  users: User[],
  businesses: Business[],
  verifications: SellerVerification[],
  events: SellerTrustEvent[],
) {
  return businesses
    .map((business) => {
      const seller =
        users.find(
          (user) => user.role === "seller" && user.businessId === business.id,
        ) ?? null;
      const verification =
        verifications.find((item) => item.businessId === business.id) ?? null;
      const statistics = computeSellerTrustStats({
        events: seller
          ? events.filter((event) => event.sellerId === seller.id)
          : [],
        sellerId: seller?.id ?? "",
        now: SEED_NOW,
      });

      return {
        businessId: business.id,
        statistics,
        checks: verification?.checks ?? [],
      };
    })
    .sort((a, b) => a.businessId.localeCompare(b.businessId));
}

async function actualSnapshot(repository: Repository) {
  const [
    users,
    businesses,
    orders,
    payments,
    ledgerEntries,
    disputes,
    trustEvents,
    verifications,
    reconcile,
  ] = await Promise.all([
    repository.getUsers(),
    repository.getBusinesses(),
    repository.getOrders(),
    repository.getPayments(),
    repository.getLedgerEntries(),
    repository.getDisputes(),
    repository.getSellerTrustEvents(),
    repository.getVerifications(),
    repository.getReconcileSnapshot(),
  ]);

  return {
    counts: {
      users: users.length,
      businesses: businesses.length,
      orders: orders.length,
      payments: payments.length,
      ledgerEntries: ledgerEntries.length,
      disputes: disputes.length,
      trustEvents: trustEvents.length,
      verifications: verifications.length,
      decisionAttempts: reconcile.decisionAttempts.length,
    },
    balances: orders
      .map((order) => ({
        orderId: order.id,
        ...summarizeLedgerEntries(
          ledgerEntries.filter((entry) => entry.orderId === order.id),
        ),
      }))
      .sort((a, b) => a.orderId.localeCompare(b.orderId)),
    paymentTotals: payments
      .map((payment) => ({
        id: payment.id,
        status: payment.status,
        type: payment.type,
        amountKobo: payment.amountKobo,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    profileNumbers: sellerProfileNumbers(
      users,
      businesses,
      verifications,
      trustEvents,
    ),
  };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Prisma seed parity", () => {
  it("matches the approved seed counts, balances and profile numbers", async () => {
    const dir = tempDir();
    const prisma = await createPrismaRepository(
      path.join(dir, "seed.sqlite"),
      SEED_NOW,
    );

    try {
      await prisma.reset(SEED_NOW);

      expect(await actualSnapshot(prisma)).toEqual(
        expectedSnapshot(buildSeedData(SEED_NOW)),
      );
    } finally {
      await prisma.close();
    }
  }, 20_000);

  it("template equals a fresh migrated and seeded database", async () => {
    const dir = tempDir();
    const freshFile = path.join(dir, "fresh.sqlite");
    const fresh = await createPrismaRepository(freshFile, SEED_NOW);

    const templateFile = path.join(dir, "template.sqlite");
    const template = await createPrismaRepository(
      templateFile,
      SEED_NOW,
      prismaTestTemplatePath(SEED_NOW),
    );

    try {
      expect(await actualSnapshot(fresh)).toEqual(await actualSnapshot(template));
      expect(readSchemaSql(freshFile)).toEqual(readSchemaSql(templateFile));
    } finally {
      await fresh.close();
      await template.close();
    }
  }, 30_000);
});
