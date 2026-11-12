import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-auth-limits-${randomUUID()}.sqlite`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as loginRoute } from "@/app/api/login/route";
import { resetRateLimitsForTests } from "@/server/auth/rate-limit";
import { closeAllDemoStores } from "@/server/store";

beforeEach(() => {
  resetRateLimitsForTests();
  vi.stubEnv("TRUST_PROXY", "0");
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await closeAllDemoStores();
});

function request(body: unknown): Request {
  return new Request("http://localhost/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("login rate limit", () => {
  it("blocks the sixth login attempt for the same email", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await loginRoute(
        request({ email: "missing@real.example", password: "wrong password" }),
      );

      expect(response.status).toBe(401);
    }

    const response = await loginRoute(
      request({ email: "missing@real.example", password: "wrong password" }),
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBeTruthy();
  });
});
