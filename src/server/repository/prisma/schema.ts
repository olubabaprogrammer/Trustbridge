import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";

type BetterSqliteStatement = {
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
  run(...params: unknown[]): { changes: number };
};

type BetterSqliteDatabase = {
  exec(sql: string): void;
  pragma(source: string): unknown;
  prepare(sql: string): BetterSqliteStatement;
  close(): void;
};

const require = createRequire(import.meta.url);
const BetterSqlite3 = require("better-sqlite3") as new (
  filePath: string,
) => BetterSqliteDatabase;

function migrationsRoot(): string {
  return path.join(process.cwd(), "prisma", "migrations");
}

export function applyMigrations(filePath: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const db = new BetterSqlite3(filePath);

  try {
    db.pragma("foreign_keys = OFF");
    const directories = fs
      .readdirSync(migrationsRoot(), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const directory of directories) {
      const migrationPath = path.join(
        migrationsRoot(),
        directory,
        "migration.sql",
      );

      if (fs.existsSync(migrationPath)) {
        db.exec(fs.readFileSync(migrationPath, "utf8"));
      }
    }
  } finally {
    db.close();
  }
}

export function createPrismaClient(filePath: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaBetterSqlite3({
      url: `file:${filePath}`,
      timeout: 5000,
    }),
  });
}

const globalForPrisma = globalThis as typeof globalThis & {
  __trustbridgePrismaClient?: PrismaClient;
};

function getOrCreatePrisma(): PrismaClient {
  if (!globalForPrisma.__trustbridgePrismaClient) {
    const rawUrl = process.env.DATABASE_URL ?? "file:./.data/trustbridge.db";
    const filePath = rawUrl.startsWith("file:") ? rawUrl.slice("file:".length) : rawUrl;
    const resolvedPath = path.resolve(
      /*turbopackIgnore: true*/ process.cwd(),
      filePath,
    );
    globalForPrisma.__trustbridgePrismaClient = createPrismaClient(resolvedPath);
  }
  return globalForPrisma.__trustbridgePrismaClient;
}

export const prisma = getOrCreatePrisma();

export async function configurePrismaClient(
  client: PrismaClient,
): Promise<void> {
  await client.$queryRawUnsafe("PRAGMA journal_mode = WAL");
  await client.$executeRawUnsafe("PRAGMA busy_timeout = 5000");
  await client.$executeRawUnsafe("PRAGMA foreign_keys = ON");
}

export function removeDatabase(filePath: string): void {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    fs.rmSync(`${filePath}${suffix}`, { force: true });
  }
}

export function readSchemaSql(filePath: string): string[] {
  const db = new BetterSqlite3(filePath);

  try {
    return (
      db
        .prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL")
        .all() as { sql: string }[]
    ).map((row) => row.sql);
  } finally {
    db.close();
  }
}

export function openReadOnlyDatabase(filePath: string): BetterSqliteDatabase {
  return new BetterSqlite3(filePath);
}
