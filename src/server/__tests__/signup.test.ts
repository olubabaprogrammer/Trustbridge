import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-signup-${randomUUID()}.sqlite`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { POST as signupRoute } from "@/app/api/signup/route";
import { resetRateLimitsForTests } from "@/server/auth/rate-limit";
import { closeAllDemoStores, demoStore } from "@/server/store";

beforeEach(async () => {
  resetRateLimitsForTests();
  await demoStore.reset("2026-11-06T12:00:00.000Z");
});

afterAll(async () => {
  await closeAllDemoStores();
});

function request(body: unknown): Request {
  return new Request("http://localhost/api/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function sellerBody(overrides: Record<string, unknown> = {}) {
  return {
    fullName: "Real Seller",
    email: "seller@real.example",
    password: "a strong password",
    role: "seller",
    businessName: "Real Studio",
    category: "fashion",
    location: "Lagos, Nigeria",
    description: "A real portfolio business.",
    ...overrides,
  };
}

describe("real signup", () => {
  it("creates a real seller with a business", async () => {
    const response = await signupRoute(request(sellerBody()));
    const body = (await response.json()) as {
      user: { id: string; realm: string; role: string; businessId: string };
    };

    expect(response.status).toBe(201);
    expect(body.user.realm).toBe("real");
    expect(body.user.role).toBe("seller");
    expect(body.user.businessId).toBeTruthy();
  });

  it("rejects reviewer and admin roles", async () => {
    for (const role of ["reviewer", "admin"]) {
      const response = await signupRoute(
        request(sellerBody({ role, email: `${role}@real.example` })),
      );

      expect(response.status).toBe(400);
      expect(
        await demoStore.getUserByEmail(`${role}@real.example`, "real"),
      ).toBeNull();
    }
  });

  it("ignores a crafted demo realm and stores the account in the real realm", async () => {
    const response = await signupRoute(
      request(
        sellerBody({
          email: "realm-ignored@real.example",
          realm: "demo",
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(
      (await demoStore.getUserByEmail("realm-ignored@real.example", "real"))
        ?.realm,
    ).toBe("real");
    expect(
      await demoStore.getUserByEmail("realm-ignored@real.example", "demo"),
    ).toBeNull();
  });

  it("rate limits repeated signup attempts", async () => {
    const body = sellerBody({ email: "limited@real.example" });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await signupRoute(request(body));
    }

    const response = await signupRoute(request(body));

    expect(response.status).toBe(429);
    expect((await response.json()).code).toBe("RATE_LIMITED");
  });

  it("does not create an admin through signup", async () => {
    await signupRoute(
      request(sellerBody({ role: "admin", email: "admin-signup@real.example" })),
    );

    const admins = (await demoStore.getUsers()).filter(
      (user) => user.realm === "real" && user.role === "reviewer",
    );

    expect(admins).toHaveLength(0);
  });
});
