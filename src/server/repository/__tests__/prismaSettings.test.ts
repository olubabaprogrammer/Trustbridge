import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  applyMigrations,
  configurePrismaClient,
  createPrismaClient,
} from "../prisma/schema";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Prisma SQLite connection settings", () => {
  it("enables WAL, busy_timeout 5000 and foreign keys on the live connection", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-settings-"));
    tempDirs.push(dir);
    const filePath = path.join(dir, "db.sqlite");
    applyMigrations(filePath);
    const client = createPrismaClient(filePath);

    try {
      await configurePrismaClient(client);

      const journal = await client.$queryRawUnsafe<{ journal_mode: string }[]>(
        "PRAGMA journal_mode",
      );
      const busy = await client.$queryRawUnsafe<{ timeout: bigint | number }[]>(
        "PRAGMA busy_timeout",
      );
      const foreignKeys = await client.$queryRawUnsafe<
        { foreign_keys: bigint | number }[]
      >("PRAGMA foreign_keys");

      expect(journal[0]?.journal_mode.toLowerCase()).toBe("wal");
      expect(Number(busy[0]?.timeout)).toBe(5000);
      expect(Number(foreignKeys[0]?.foreign_keys)).toBe(1);
    } finally {
      await client.$disconnect();
    }
  }, 20_000);
});
