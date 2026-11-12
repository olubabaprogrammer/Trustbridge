import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  applyMigrations,
  openReadOnlyDatabase,
  readSchemaSql,
} from "../prisma/schema";
import {
  AUDIT_ACTIONS,
  BUSINESS_CATEGORIES,
  CANCELLED_BY,
  COMPLETION_TIMINGS,
  CURRENCIES,
  DISPUTE_OUTCOMES,
  DISPUTE_REASON_CATEGORIES,
  DISPUTE_STATUSES,
  EVIDENCE_TYPES,
  LEDGER_ENTRY_TYPES,
  MILESTONE_STATUSES,
  ORDER_EVENT_TYPES,
  ORDER_STATUSES,
  PAYMENT_EVENT_TYPES,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  TRUST_EVENT_KINDS,
  USER_ROLES,
  VERIFICATION_CHECK_NAMES,
  VERIFICATION_STATUSES,
} from "../prisma/constants";

const tempDirs: string[] = [];

function freshDatabase(): { dir: string; filePath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-rawsql-"));
  tempDirs.push(dir);
  const filePath = path.join(dir, "db.sqlite");
  applyMigrations(filePath);

  return { dir, filePath };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const APPEND_ONLY_TABLES = [
  "LedgerEntry",
  "AuditLogEntry",
  "Evidence",
  "DisputeEvidence",
  "ProcessedPaymentEvent",
  "SellerTrustEvent",
];

describe("raw migration SQL", () => {
  it("keeps the partial index, CHECK constraints and append-only triggers", () => {
    const { filePath } = freshDatabase();
    const db = openReadOnlyDatabase(filePath);

    try {
      const indexList = db
        .prepare("PRAGMA index_list('Dispute')")
        .all() as {
        name: string;
        partial: number;
      }[];
      const openIndex = indexList.find(
        (index) => index.name === "Dispute_one_open_per_order",
      );

      expect(openIndex?.partial).toBe(1);

      const triggers = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name",
        )
        .all() as { name: string }[];
      const triggerNames = triggers.map((trigger) => trigger.name);

      for (const table of APPEND_ONLY_TABLES) {
        expect(triggerNames).toContain(`${table}_no_update`);
        expect(triggerNames).toContain(`${table}_no_delete`);
      }

      expect(triggerNames).toContain("SellerTrustEvent_order_guard");
      expect(triggerNames).toContain("SellerTrustEvent_status_guard");

      const trustForeignKeys = db
        .prepare("PRAGMA foreign_key_list('SellerTrustEvent')")
        .all() as { table: string }[];
      expect(trustForeignKeys.map((key) => key.table).sort()).toEqual([
        "Dispute",
        "Order",
      ]);

      const objects = db
        .prepare(
          "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL",
        )
        .all() as { sql: string }[];
      const sql = objects.map((row) => row.sql).join("\n");

      expect(sql).toContain("Dispute_one_open_per_order");
      expect(sql).toContain("Order_status_check");
      expect(sql).toContain("LedgerEntry_no_update");
      expect(sql).toContain("LedgerEntry_no_delete");
      expect(sql).toContain("SellerTrustEvent_status_guard");
      expect(sql).toContain("completed requires a completed order");
    } finally {
      db.close();
    }
  });

  it("keeps every CHECK value list equal to the TypeScript union", () => {
    const { filePath } = freshDatabase();
    const sql = readSchemaSql(filePath).join("\n");

    function checkList(constraint: string): string[] {
      const match = new RegExp(
        `CONSTRAINT "${constraint}" CHECK \\(.*? IN \\(([^)]*)\\)\\)`,
      ).exec(sql);

      if (!match) {
        throw new Error(`Missing CHECK constraint ${constraint}`);
      }

      return [...match[1].matchAll(/'([^']*)'/g)].map((item) => item[1]);
    }

    const expected: [string, readonly string[]][] = [
      ["User_role_check", USER_ROLES],
      ["Business_category_check", BUSINESS_CATEGORIES],
      ["Order_currency_check", CURRENCIES],
      ["Order_status_check", ORDER_STATUSES],
      ["Milestone_status_check", MILESTONE_STATUSES],
      ["AuditLogEntry_actorRole_check", USER_ROLES],
      ["AuditLogEntry_action_check", AUDIT_ACTIONS],
      ["AuditLogEntry_event_check", ORDER_EVENT_TYPES],
      ["AuditLogEntry_fromStatus_check", ORDER_STATUSES],
      ["AuditLogEntry_toStatus_check", ORDER_STATUSES],
      ["Payment_type_check", PAYMENT_TYPES],
      ["Payment_currency_check", CURRENCIES],
      ["Payment_status_check", PAYMENT_STATUSES],
      ["LedgerEntry_type_check", LEDGER_ENTRY_TYPES],
      ["Evidence_type_check", EVIDENCE_TYPES],
      ["Dispute_reasonCategory_check", DISPUTE_REASON_CATEGORIES],
      ["Dispute_status_check", DISPUTE_STATUSES],
      ["Dispute_outcome_check", DISPUTE_OUTCOMES],
      ["DisputeEvidence_submittedByRole_check", USER_ROLES],
      ["DisputeDecision_outcome_check", DISPUTE_OUTCOMES],
      ["DisputeDecisionAttempt_outcome_check", DISPUTE_OUTCOMES],
      ["DisputeDecisionLeg_kind_check", ["release", "refund"]],
      ["SellerTrustEvent_kind_check", TRUST_EVENT_KINDS],
      ["SellerTrustEvent_timing_check", COMPLETION_TIMINGS],
      ["SellerTrustEvent_cancelledBy_check", CANCELLED_BY],
      ["SellerTrustEvent_fromStatus_check", ORDER_STATUSES],
      ["SellerTrustEvent_outcome_check", DISPUTE_OUTCOMES],
      ["SellerVerificationCheck_name_check", VERIFICATION_CHECK_NAMES],
      ["SellerVerificationCheck_status_check", VERIFICATION_STATUSES],
      ["ProcessedPaymentEvent_type_check", PAYMENT_EVENT_TYPES],
      ["ProcessedPaymentEvent_currency_check", CURRENCIES],
    ];

    for (const [constraint, values] of expected) {
      expect(checkList(constraint), constraint).toEqual([...values]);
    }
  });

  it("does not generate a migration that drops the raw SQL", () => {
    const { filePath } = freshDatabase();
    const cliPath = path.join(
      process.cwd(),
      "node_modules",
      "prisma",
      "build",
      "index.js",
    );
    const output = execFileSync(
      process.execPath,
      [
        cliPath,
        "migrate",
        "diff",
        "--from-migrations",
        "prisma/migrations",
        "--to-schema",
        "prisma/schema.prisma",
        "--script",
        "--exit-code",
      ],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        env: { ...process.env, DATABASE_URL: `file:${filePath}` },
      },
    );

    expect(output).toContain("This is an empty migration.");
    expect(output).not.toMatch(/DROP\s+(INDEX|TRIGGER|TABLE)/i);
  }, 60_000);
});
