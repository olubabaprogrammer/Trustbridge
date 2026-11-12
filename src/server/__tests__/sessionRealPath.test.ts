import { NextResponse } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { clearLegacyDemoCookie } from "@/lib/session";

import { hashPassword, verifyPassword } from "@/lib/password";
import { authenticateRealUser } from "@/server/auth/accounts";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
  cleanupExpiredSessions,
  createSessionForUser,
  deleteSessionToken,
  hashSessionToken,
  readSessionTokenFromCookieHeader,
  resolveSessionToken,
} from "@/server/auth/sessions";
import {
  createTempPrisma,
  removeTempPrisma,
  type TempPrisma,
} from "@/server/repository/__tests__/prismaTestUtils";
import type { Repository } from "@/server/repository/types";
import type { User } from "@/types";

const NOW_MS = Date.parse("2026-11-12T12:00:00.000Z");
const PASSWORD = "correct horse battery staple";

let temp: TempPrisma;
let repository: Repository;
let realUser: User;

beforeAll(async () => {
  temp = await createTempPrisma("2026-11-01T00:00:00.000Z");
  repository = temp.repository;
  realUser = {
    id: "usr_real_buyer",
    fullName: "Real Buyer",
    email: "buyer@real.example",
    role: "buyer",
    businessId: null,
    realm: "real",
    createdAt: new Date(NOW_MS).toISOString(),
  };

  await repository.createUser(realUser, await hashPassword(PASSWORD));
});

afterAll(async () => {
  await repository?.close();
  if (temp) {
    removeTempPrisma(temp);
  }
});

describe("real password and session path", () => {
  it("stores passwords as scrypt hashes and rejects a wrong password", async () => {
    const authUser = await repository.getAuthUserByEmail(
      realUser.email,
      "real",
    );

    expect(authUser?.passwordHash).toBeTruthy();
    expect(authUser?.passwordHash).not.toBe(PASSWORD);
    expect(await verifyPassword(PASSWORD, authUser!.passwordHash!)).toBe(true);
    expect(await verifyPassword("wrong password", authUser!.passwordHash!)).toBe(
      false,
    );
    expect(await authenticateRealUser(repository, realUser.email, PASSWORD)).toEqual(
      realUser,
    );
    expect(
      await authenticateRealUser(repository, realUser.email, "wrong password"),
    ).toBeNull();
  });

  it("allows an email once per realm and rejects a repeat within a realm", async () => {
    const sharedEmail = "amara@amarathreads.example";
    const realCopy: User = {
      ...realUser,
      id: "usr_real_shared_email",
      email: sharedEmail,
    };

    await repository.createUser(realCopy, null);

    expect((await repository.getUserByEmail(sharedEmail, "real"))?.id).toBe(
      realCopy.id,
    );
    expect((await repository.getUserByEmail(sharedEmail, "demo"))?.id).toBe(
      "usr_seller_amara",
    );

    await expect(
      repository.createUser(
        { ...realCopy, id: "usr_real_shared_email_2" },
        null,
      ),
    ).rejects.toThrow();
  });

  it("stores only the hash of the session token", async () => {
    const { token } = await createSessionForUser(repository, realUser, NOW_MS);
    const byHash = await repository.getSessionByTokenHash(
      hashSessionToken(token),
    );
    const byRawToken = await repository.getSessionByTokenHash(token);

    expect(byHash?.user.id).toBe(realUser.id);
    expect(byHash?.session.tokenHash).toBe(hashSessionToken(token));
    expect(byHash?.session.tokenHash).not.toBe(token);
    expect(byRawToken).toBeNull();
  });

  it("resolves a cookie token to the session user", async () => {
    const { token } = await createSessionForUser(repository, realUser, NOW_MS);
    const fromCookie = readSessionTokenFromCookieHeader(
      `demoUserId=usr_reviewer_kemi; ${SESSION_COOKIE}=${token}`,
    );

    expect(fromCookie).toBe(token);
    expect(await resolveSessionToken(repository, fromCookie, NOW_MS)).toEqual(
      realUser,
    );
  });

  it("ignores a forged or old demoUserId cookie", async () => {
    expect(
      readSessionTokenFromCookieHeader("demoUserId=usr_reviewer_kemi"),
    ).toBeNull();
    expect(await resolveSessionToken(repository, "forged-token", NOW_MS)).toBeNull();
  });

  it("rejects an expired session and deletes it", async () => {
    const { token, session } = await createSessionForUser(
      repository,
      realUser,
      NOW_MS - SESSION_MAX_AGE_MS - 1,
    );

    expect(await resolveSessionToken(repository, token, NOW_MS)).toBeNull();
    expect(
      await repository.getSessionByTokenHash(session.tokenHash),
    ).toBeNull();
  });

  it("deletes expired sessions on login", async () => {
    const expired = await repository.createSession({
      id: "ses_expired_login",
      userId: realUser.id,
      realm: "real",
      tokenHash: hashSessionToken("expired-login-token"),
      createdAt: new Date(NOW_MS - SESSION_MAX_AGE_MS - 1).toISOString(),
      expiresAt: new Date(NOW_MS - 1).toISOString(),
    });

    await createSessionForUser(repository, realUser, NOW_MS);

    expect(
      await repository.getSessionByTokenHash(expired.tokenHash),
    ).toBeNull();
  });

  it("deletes expired sessions on startup cleanup", async () => {
    const expired = await repository.createSession({
      id: "ses_expired_startup",
      userId: realUser.id,
      realm: "real",
      tokenHash: hashSessionToken("expired-startup-token"),
      createdAt: new Date(NOW_MS - SESSION_MAX_AGE_MS - 1).toISOString(),
      expiresAt: new Date(NOW_MS - 1).toISOString(),
    });

    expect(await cleanupExpiredSessions(repository, NOW_MS)).toBeGreaterThan(0);
    expect(
      await repository.getSessionByTokenHash(expired.tokenHash),
    ).toBeNull();
  });

  it("logout invalidates the session", async () => {
    const { token } = await createSessionForUser(repository, realUser, NOW_MS);

    await deleteSessionToken(repository, token);

    expect(await resolveSessionToken(repository, token, NOW_MS)).toBeNull();
  });

  it("logout clears the legacy demoUserId cookie", () => {
    const response = NextResponse.json({ ok: true });

    clearLegacyDemoCookie(response);

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("demoUserId=");
    expect(setCookie.toLowerCase()).toContain("max-age=0");
  });

  it("does not allow a demo account through real login", async () => {
    const demo = (await repository.getUsers()).find(
      (user) => user.realm === "demo" && user.role === "buyer",
    );

    expect(demo).toBeTruthy();
    expect(
      await authenticateRealUser(repository, demo!.email, "any password"),
    ).toBeNull();
  });
});
