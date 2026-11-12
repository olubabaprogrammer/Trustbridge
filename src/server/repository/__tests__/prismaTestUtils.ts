import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { createPrismaRepository } from "../prisma";
import { prismaTestTemplatePath } from "../prisma/templates";
import type { Repository } from "../types";

export const PRISMA_SEED_NOW = "2026-11-06T12:00:00.000Z";

export type TempPrisma = {
  dir: string;
  filePath: string;
  repository: Repository;
};

export async function createTempPrisma(
  seedNow = PRISMA_SEED_NOW,
): Promise<TempPrisma> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trustbridge-prisma-"));
  const filePath = path.join(dir, "db.sqlite");
  const repository = await createPrismaRepository(
    filePath,
    seedNow,
    prismaTestTemplatePath(seedNow),
  );

  return { dir, filePath, repository };
}

export function removeTempPrisma(temp: TempPrisma): void {
  fs.rmSync(temp.dir, { recursive: true, force: true });
}
