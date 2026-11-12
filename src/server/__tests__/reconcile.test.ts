import { execFileSync } from "node:child_process";

import { afterEach, describe, expect, it } from "vitest";

import { formatReconcileReport, reconcileStore } from "@/server/reconcile";
import { openReadOnlyDatabase } from "@/server/repository/prisma/schema";
import {
  createTempPrisma,
  removeTempPrisma,
  type TempPrisma,
} from "@/server/repository/__tests__/prismaTestUtils";

const tempDatabases: TempPrisma[] = [];

async function freshDatabase(): Promise<TempPrisma> {
  const temp = await createTempPrisma();
  tempDatabases.push(temp);
  return temp;
}

function withDatabase<T>(
  temp: TempPrisma,
  work: (db: ReturnType<typeof openReadOnlyDatabase>) => T,
): T {
  const db = openReadOnlyDatabase(temp.filePath);

  try {
    return work(db);
  } finally {
    db.close();
  }
}

afterEach(async () => {
  for (const temp of tempDatabases.splice(0)) {
    await temp.repository.close();
    removeTempPrisma(temp);
  }
});

describe("reconcile", () => {
  it("passes the seeded database", async () => {
    const temp = await freshDatabase();

    expect(await reconcileStore(temp.repository)).toEqual([]);
    expect(formatReconcileReport([])).toBe("PASS");
  });

  it("reports an order whose releases and refunds exceed its funding", async () => {
    const temp = await freshDatabase();

    withDatabase(temp, (db) => {
      db.exec(`
        INSERT INTO "Payment" ("id","orderId","milestoneId","type","amountKobo","currency","status","reference","eventId","idempotencyKey","simulated","createdAt")
        VALUES ('pay_reconcile_overdraw','ord_1003',NULL,'refund',6000001,'NGN','succeeded','pay_reconcile_overdraw',NULL,NULL,1,'2026-11-12T00:00:00.000Z');
        INSERT INTO "LedgerEntry" ("id","paymentReference","orderId","milestoneId","type","amountKobo","idempotencyKey","createdAt")
        VALUES ('led_reconcile_overdraw','pay_reconcile_overdraw','ord_1003',NULL,'refunded',6000001,'reconcile:overdraw','2026-11-12T00:00:00.000Z');
      `);
    });

    const violations = await reconcileStore(temp.repository);
    expect(violations.map((violation) => violation.code)).toEqual([
      "ORDER_OVERDRAWN",
    ]);
  });

  it("reports a ledger entry that does not match its succeeded payment", async () => {
    const temp = await freshDatabase();

    withDatabase(temp, (db) => {
      db.exec(`
        INSERT INTO "LedgerEntry" ("id","paymentReference","orderId","milestoneId","type","amountKobo","idempotencyKey","createdAt")
        VALUES ('led_reconcile_mismatch','pay_seed_1003_funding','ord_1003',NULL,'funded',1,'reconcile:mismatch','2026-11-12T00:00:00.000Z');
      `);
    });

    const violations = await reconcileStore(temp.repository);
    expect(violations.map((violation) => violation.code)).toEqual([
      "LEDGER_PAYMENT_MISMATCH",
    ]);
  });

  it("reports a succeeded payment with no matching ledger entry", async () => {
    const temp = await freshDatabase();

    withDatabase(temp, (db) => {
      db.exec(`
        INSERT INTO "Payment" ("id","orderId","milestoneId","type","amountKobo","currency","status","reference","eventId","idempotencyKey","simulated","createdAt")
        VALUES ('pay_reconcile_missing','ord_1003',NULL,'funding',123456,'NGN','succeeded','pay_reconcile_missing',NULL,NULL,1,'2026-11-12T00:00:00.000Z');
      `);
    });

    const violations = await reconcileStore(temp.repository);
    expect(violations.map((violation) => violation.code)).toEqual([
      "PAYMENT_LEDGER_MISSING",
    ]);
  });

  it("reports a completed or cancelled order with no trust event", async () => {
    const temp = await freshDatabase();

    withDatabase(temp, (db) => {
      db.exec(`
        INSERT INTO "Order" ("id","reference","buyerId","sellerId","businessId","title","description","quantity","totalAmountKobo","currency","status","version","createdAt","updatedAt")
        VALUES ('ord_reconcile_completed','TB-RECONCILE-COMPLETED','usr_buyer_chiamaka','usr_seller_amara','biz_amara','Missing trust completion','No trust event.',1,100000,'NGN','completed',1,'2026-11-12T00:00:00.000Z','2026-11-12T00:00:00.000Z');
        INSERT INTO "Order" ("id","reference","buyerId","sellerId","businessId","title","description","quantity","totalAmountKobo","currency","status","version","createdAt","updatedAt")
        VALUES ('ord_reconcile_cancelled','TB-RECONCILE-CANCELLED','usr_buyer_chiamaka','usr_seller_amara','biz_amara','Missing trust cancellation','No trust event.',1,100000,'NGN','cancelled',1,'2026-11-12T00:00:00.000Z','2026-11-12T00:00:00.000Z');
      `);
    });

    const violations = await reconcileStore(temp.repository);
    expect(
      violations.filter(
        (violation) => violation.code === "ORDER_TRUST_EVENT_MISSING",
      ),
    ).toHaveLength(2);
  });

  it("prints PASS and exits zero from npm run db:reconcile", async () => {
    const temp = await freshDatabase();
    await temp.repository.close();

    const output = execFileSync(
      process.execPath,
      [
        "--experimental-strip-types",
        "--disable-warning=ExperimentalWarning",
        "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
        "--import",
        "./scripts/ts-path-register.mjs",
        "scripts/db-reconcile.ts",
      ],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: `file:${temp.filePath}` },
        encoding: "utf8",
      },
    );

    expect(output.trim()).toBe("PASS");
  });

  it("prints violations and exits nonzero from npm run db:reconcile", async () => {
    const temp = await freshDatabase();

    withDatabase(temp, (db) => {
      db.exec(`
        INSERT INTO "Payment" ("id","orderId","milestoneId","type","amountKobo","currency","status","reference","eventId","idempotencyKey","simulated","createdAt")
        VALUES ('pay_reconcile_cli','ord_1003',NULL,'funding',123456,'NGN','succeeded','pay_reconcile_cli',NULL,NULL,1,'2026-11-12T00:00:00.000Z');
      `);
    });
    await temp.repository.close();

    let stdout = "";
    let status: number | null = null;

    try {
      execFileSync(
        process.execPath,
        [
          "--experimental-strip-types",
          "--disable-warning=ExperimentalWarning",
          "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
          "--import",
          "./scripts/ts-path-register.mjs",
          "scripts/db-reconcile.ts",
        ],
        {
          cwd: process.cwd(),
          env: { ...process.env, DATABASE_URL: `file:${temp.filePath}` },
          encoding: "utf8",
        },
      );
    } catch (error) {
      const failure = error as { stdout?: string; status?: number };
      stdout = failure.stdout ?? "";
      status = failure.status ?? null;
    }

    expect(status).toBe(1);
    expect(stdout).toContain("PAYMENT_LEDGER_MISSING");
  });
});
