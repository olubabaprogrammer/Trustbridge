import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dataFile = path.join(root, ".data", "db.json");
const port = process.env.E2E_PORT ?? "3210";
const nextBin = path.join(
  root,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);

fs.rmSync(dataFile, { force: true });

const child = spawn(
  process.execPath,
  [nextBin, "dev", "--port", port],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, E2E: "1" },
  },
);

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
