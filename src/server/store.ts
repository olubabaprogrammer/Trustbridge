import path from "node:path";

import { createJsonRepository } from "@/server/repository/json";
import type { Repository } from "@/server/repository/types";

export { buildSeedData } from "@/server/repository/jsonData";
export type { DemoStoreData } from "@/server/repository/jsonData";

export type DemoStore = Repository;

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

export function createDemoStore(
  filePath: string,
  seedNow: string,
): Repository {
  return createJsonRepository(filePath, seedNow);
}

const globalForStore = globalThis as typeof globalThis & {
  __trustbridgeDemoStore?: Repository;
};

export const demoStore: Repository =
  globalForStore.__trustbridgeDemoStore ??
  createDemoStore(DATA_FILE, new Date().toISOString());

if (process.env.NODE_ENV !== "production") {
  globalForStore.__trustbridgeDemoStore = demoStore;
}
