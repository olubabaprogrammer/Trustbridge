import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const databaseUrl =
  process.env.DATABASE_URL ?? "file:./.data/trustbridge.db";
const databasePath = path.resolve(
  root,
  databaseUrl.startsWith("file:")
    ? databaseUrl.slice("file:".length)
    : databaseUrl,
);
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

execFileSync(process.execPath, [prismaCli, "generate"], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
execFileSync(
  process.execPath,
  [
    "--experimental-strip-types",
    "--disable-warning=ExperimentalWarning",
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
    "--import",
    "./scripts/ts-path-register.mjs",
    "./scripts/db-seed.ts",
  ],
  {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  },
);
