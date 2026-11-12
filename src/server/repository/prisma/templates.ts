import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  applyMigrations,
  configurePrismaClient,
  createPrismaClient,
  removeDatabase,
} from "./schema";
import { seedPrisma } from "./seed";
import { buildSeedData } from "../seedData";

const templateRoot = path.join(os.tmpdir(), "trustbridge-prisma-templates");

const seededTemplates: Record<string, string> = {
  "2026-11-01T00:00:00.000Z": "2026-11-01T00:00:00.000Z.sqlite",
  "2026-11-06T12:00:00.000Z": "2026-11-06T12:00:00.000Z.sqlite",
  "2027-01-06T12:00:00.000Z": "2027-01-06T12:00:00.000Z.sqlite",
};

export function prismaTestTemplatePath(seedNow: string): string | undefined {
  if (process.env.NODE_ENV !== "test") {
    return undefined;
  }

  const fileName = seededTemplates[seedNow];
  if (!fileName) return undefined;
  const safeSeedNow = seedNow.replace(/[^a-zA-Z0-9_-]/g, "_");
  return path.join(templateRoot, `${safeSeedNow}.sqlite`);
}

export function resetPrismaTestTemplates(): void {
  fs.rmSync(templateRoot, { recursive: true, force: true });
  fs.mkdirSync(templateRoot, { recursive: true });
}

export async function buildPrismaTestTemplate(seedNow: string): Promise<void> {
  const filePath = prismaTestTemplatePath(seedNow);
  if (!filePath) throw new Error(`No Prisma test template configured for seed ${seedNow}`);

  removeDatabase(filePath);
  applyMigrations(filePath);
  const client = createPrismaClient(filePath);
  try {
    await configurePrismaClient(client);
    await seedPrisma(client, buildSeedData(seedNow));
    await client.$executeRawUnsafe("PRAGMA journal_mode = DELETE");
  } finally {
    await client.$disconnect();
  }
}

export function copyPrismaDatabase(sourcePath: string, targetPath: string): void {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.copyFileSync(sourcePath, targetPath);
}

