import { createHash, randomBytes, randomUUID } from "node:crypto";

import type { RepositoryClient } from "@/server/repository/types";
import type { SessionRecord, User } from "@/types";

export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE = "tb_session";

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function makeToken(): string {
  return randomBytes(32).toString("base64url");
}

export function readSessionTokenFromCookieHeader(
  cookieHeader: string | null,
): string | null {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");

    if (separator === -1) {
      continue;
    }

    const name = part.slice(0, separator).trim();

    if (name === SESSION_COOKIE) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }

  return null;
}

export async function createSessionForUser(
  store: RepositoryClient,
  user: User,
  nowMs: number = Date.now(),
): Promise<{ token: string; session: SessionRecord }> {
  const now = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + SESSION_MAX_AGE_MS).toISOString();

  await store.deleteExpiredSessions(now);

  const token = makeToken();
  const session = await store.createSession({
    id: `ses_${randomUUID()}`,
    userId: user.id,
    realm: user.realm,
    tokenHash: hashSessionToken(token),
    createdAt: now,
    expiresAt,
  });

  return { token, session };
}

export async function resolveSessionToken(
  store: RepositoryClient,
  token: string | null | undefined,
  nowMs: number = Date.now(),
): Promise<User | null> {
  if (!token) {
    return null;
  }

  const row = await store.getSessionByTokenHash(hashSessionToken(token));

  if (!row) {
    return null;
  }

  if (Date.parse(row.session.expiresAt) <= nowMs) {
    await store.deleteSessionByTokenHash(row.session.tokenHash);
    return null;
  }

  return row.user;
}

export async function deleteSessionToken(
  store: RepositoryClient,
  token: string | null | undefined,
): Promise<void> {
  if (!token) {
    return;
  }

  await store.deleteSessionByTokenHash(hashSessionToken(token));
}

export async function cleanupExpiredSessions(
  store: RepositoryClient,
  nowMs: number = Date.now(),
): Promise<number> {
  return store.deleteExpiredSessions(new Date(nowMs).toISOString());
}
