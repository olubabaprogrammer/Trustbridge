import fs from "node:fs";
import path from "node:path";

import { buildSeedData } from "../src/server/repository/jsonData";
import { seedPrisma } from "../src/server/repository/prisma/seed";
import {
  applyMigrations,
  createPrismaClient,
} from "../src/server/repository/prisma/schema";

const databaseUrl =
  process.env.DATABASE_URL ?? "file:./.data/trustbridge.db";
const filePath = path.resolve(
  process.cwd(),
  databaseUrl.startsWith("file:")
    ? databaseUrl.slice("file:".length)
    : databaseUrl,
);

fs.mkdirSync(path.dirname(filePath), { recursive: true });

if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
  applyMigrations(filePath);
}

const client = createPrismaClient(filePath);

try {
  const existing = await client.user.count();

  if (existing > 0) {
    console.log("Database already contains data; skipping seed.");
  } else {
    await seedPrisma(
      client,
      buildSeedData(new Date().toISOString()),
    );
    console.log(`Seeded ${filePath}.`);
  }
} finally {
  await client.$disconnect();
}
