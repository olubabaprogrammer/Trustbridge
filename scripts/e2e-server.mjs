import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const databaseUrl = "file:./.data/e2e.db";
const databasePath = path.join(root, ".data", "e2e.db");
const prepareScript = path.join(root, "scripts", "db-prepare.mjs");
const port = process.env.E2E_PORT ?? "3210";
const nextBin = path.join(
  root,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);

for (const suffix of ["", "-journal", "-wal", "-shm"]) {
  fs.rmSync(`${databasePath}${suffix}`, { force: true });
}

execFileSync(process.execPath, [prepareScript], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: databaseUrl },
});

const nextMode = process.env.E2E_MODE === "prod" ? "start" : "dev";
const origin = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, [nextBin, nextMode, "--port", port], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    E2E: "1",
    DATABASE_URL: databaseUrl,
    APP_ORIGIN: origin,
    TRUST_PROXY: "0",
    PAYMENT_PROVIDER: "simulated",
    PAYMENT_WEBHOOK_SECRET:
      process.env.PAYMENT_WEBHOOK_SECRET ?? "trustbridge-e2e-secret",
    ADMIN_EMAIL: "e2e-admin@trustbridge.test",
    ADMIN_PASSWORD: "e2e-admin-password-only",
    ALLOW_INSECURE_COOKIES: "1",
  },
});

function stop() {
  if (child.exitCode !== null || child.killed) {
    return;
  }

  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
    return;
  }

  child.kill("SIGTERM");
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => {
  process.exit(code ?? 0);
});
