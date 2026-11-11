import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { buildSellerDirectory } from "@/server/sellerPublicProfile";
import { summarizeLedgerEntries } from "@/server/payments/ledger";
import { createJsonRepository } from "../json";
import { createPrismaRepository } from "../prisma";
import type { Repository } from "../types";

const SEED_NOW = "2026-11-06T12:00:00.000Z";
const tempDirs: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-parity-"));
  tempDirs.push(dir);
  return dir;
}

async function snapshot(repository: Repository) {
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
    profiles,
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
    buildSellerDirectory(repository, SEED_NOW),
  ]);

  const balances = orders
    .map((order) => ({
      orderId: order.id,
      ...summarizeLedgerEntries(
        ledgerEntries.filter((entry) => entry.orderId === order.id),
      ),
    }))
    .sort((a, b) => a.orderId.localeCompare(b.orderId));

  const paymentTotals = payments
    .map((payment) => ({
      id: payment.id,
      status: payment.status,
      type: payment.type,
      amountKobo: payment.amountKobo,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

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
    balances,
    paymentTotals,
    profileNumbers: profiles
      .map((profile) => ({
        businessId: profile.businessId,
        statistics: profile.statistics,
        checks: profile.verification.checks,
      }))
      .sort((a, b) => a.businessId.localeCompare(b.businessId)),
  };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Prisma seed parity", () => {
  it("matches the JSON seed counts, balances and profile numbers", async () => {
    const dir = tempDir();
    const json = createJsonRepository(path.join(dir, "seed.json"), SEED_NOW);
    const prisma = await createPrismaRepository(
      path.join(dir, "seed.sqlite"),
      SEED_NOW,
    );

    try {
      await json.reset(SEED_NOW);
      await prisma.reset(SEED_NOW);

      expect(await snapshot(prisma)).toEqual(await snapshot(json));
    } finally {
      await json.close();
      await prisma.close();
    }
  }, 20_000);
});
