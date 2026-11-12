import { hashPassword, verifyPassword } from "@/lib/password";
import type { RepositoryClient } from "@/server/repository/types";
import type { User } from "@/types";

let dummyHashPromise: Promise<string> | null = null;

function dummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword("trustbridge-not-a-real-password");
  return dummyHashPromise;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function authenticateRealUser(
  store: RepositoryClient,
  email: string,
  password: string,
): Promise<User | null> {
  const normalizedEmail = normalizeEmail(email);
  const authUser = await store.getAuthUserByEmail(normalizedEmail, "real");

  if (!authUser?.passwordHash) {
    await verifyPassword(password, await dummyHash());
    return null;
  }

  const valid = await verifyPassword(password, authUser.passwordHash);
  return valid ? authUser.user : null;
}

export async function findDemoAccount(
  store: RepositoryClient,
  userId: string,
): Promise<User | null> {
  const authUser = await store.getAuthUserById(userId);

  if (
    !authUser ||
    authUser.user.realm !== "demo" ||
    authUser.passwordHash !== null
  ) {
    return null;
  }

  return authUser.user;
}
