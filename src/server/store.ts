import path from "node:path";

import { createLazyPrismaRepository } from "@/server/repository/prisma";
import { prismaTestTemplatePath } from "@/server/repository/prisma/templates";
import type { Repository } from "@/server/repository/types";

export { buildSeedData } from "@/server/repository/seedData";
export type { DemoStoreData } from "@/server/repository/seedData";

export type DemoStore = Repository;

export const DEFAULT_DATABASE_URL = "file:./.data/trustbridge.db";

function databasePathFromUrl(url: string): string {
  const filePath = url.startsWith("file:") ? url.slice("file:".length) : url;

  return path.resolve(/* turbopackIgnore: true */ process.cwd(), filePath);
}

const testStores = new Set<Repository>();

export function createDemoStore(
  filePath: string,
  seedNow: string,
  templatePath?: string,
): Repository {
  const store = createLazyPrismaRepository(
    filePath,
    seedNow,
    templatePath ?? prismaTestTemplatePath(seedNow),
  );

  if (process.env.NODE_ENV === "test") {
    testStores.add(store);
  }

  return store;
}

export async function closeAllDemoStores(): Promise<void> {
  const stores = [...testStores];
  testStores.clear();
  await Promise.all(stores.map((store) => store.close()));
}

const databasePath = databasePathFromUrl(
  process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
);

const globalForStore = globalThis as typeof globalThis & {
  __trustbridgeDemoStore?: Repository;
};

export const demoStore: Repository =
  globalForStore.__trustbridgeDemoStore ??
  createDemoStore(databasePath, new Date().toISOString());

if (process.env.NODE_ENV !== "production") {
  globalForStore.__trustbridgeDemoStore = demoStore;
}
