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
const prepareScript = path.join(root, "scripts", "db-prepare.mjs");

for (const suffix of ["", "-journal", "-wal", "-shm"]) {
  fs.rmSync(`${databasePath}${suffix}`, { force: true });
}

execFileSync(process.execPath, [prepareScript], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
