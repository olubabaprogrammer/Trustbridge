import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { verifyPassword } from "@/lib/password";
import { ensureAdmin } from "@/server/auth/admin";
import {
  createTempPrisma,
  removeTempPrisma,
  type TempPrisma,
} from "@/server/repository/__tests__/prismaTestUtils";

let temp: TempPrisma;

beforeAll(async () => {
  temp = await createTempPrisma("2026-11-01T00:00:00.000Z");
});

afterAll(async () => {
  await temp?.repository.close();
  if (temp) {
    removeTempPrisma(temp);
  }
});

function env(email?: string, password?: string): NodeJS.ProcessEnv {
  return { ...process.env, ADMIN_EMAIL: email, ADMIN_PASSWORD: password };
}

describe("admin bootstrap", () => {
  it("creates one real admin and does not overwrite it", async () => {
    const first = await ensureAdmin(
      temp.repository,
      env("admin@real.example", "admin password one"),
    );
    const second = await ensureAdmin(
      temp.repository,
      env("admin@real.example", "admin password two"),
    );
    const admins = (await temp.repository.getUsers()).filter(
      (user) => user.realm === "real" && user.role === "reviewer",
    );
    const auth = await temp.repository.getAuthUserByEmail(
      "admin@real.example",
      "real",
    );

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(admins).toHaveLength(1);
    expect(auth?.passwordHash).not.toBe("admin password one");
    expect(
      await verifyPassword("admin password one", auth!.passwordHash!),
    ).toBe(true);
  });

  it("creates one admin under a concurrent bootstrap race", async () => {
    const other = await createTempPrisma("2026-11-01T00:00:00.000Z");

    try {
      await Promise.all([
        ensureAdmin(other.repository, env("race@real.example", "race password one")),
        ensureAdmin(other.repository, env("race@real.example", "race password two")),
      ]);
      const admins = (await other.repository.getUsers()).filter(
        (user) => user.realm === "real" && user.role === "reviewer",
      );

      expect(admins).toHaveLength(1);
    } finally {
      await other.repository.close();
      removeTempPrisma(other);
    }
  });

  it("creates no admin when a variable is missing", async () => {
    const other = await createTempPrisma("2026-11-01T00:00:00.000Z");

    try {
      const result = await ensureAdmin(other.repository, env("missing@real.example", undefined));
      const admins = (await other.repository.getUsers()).filter(
        (user) => user.realm === "real" && user.role === "reviewer",
      );

      expect(result.created).toBe(false);
      expect(admins).toHaveLength(0);
    } finally {
      await other.repository.close();
      removeTempPrisma(other);
    }
  });
});
