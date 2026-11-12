import { randomUUID } from "node:crypto";

import { hashPassword, passwordLengthError } from "@/lib/password";
import { normalizeEmail } from "@/server/auth/accounts";
import type { RepositoryClient } from "@/server/repository/types";
import { demoStore } from "@/server/store";
import type { User } from "@/types";

export async function ensureAdmin(
  store: RepositoryClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ created: boolean }> {
  const rawEmail = env.ADMIN_EMAIL?.trim() ?? "";
  const password = env.ADMIN_PASSWORD ?? "";

  if (!rawEmail || !password) {
    console.warn(
      "[auth] No admin created. Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment to create the real-realm admin.",
    );
    return { created: false };
  }

  const passwordError = passwordLengthError(password);

  if (passwordError) {
    console.warn(
      `[auth] No admin created. ADMIN_PASSWORD is not acceptable: ${passwordError}`,
    );
    return { created: false };
  }

  const reviewers = await store.getUsers();
  const existingAdmin = reviewers.find(
    (user) => user.realm === "real" && user.role === "reviewer",
  );

  if (existingAdmin) {
    return { created: false };
  }

  const email = normalizeEmail(rawEmail);
  const emailOwner = await store.getUserByEmail(email, "real");

  if (emailOwner) {
    console.warn(
      "[auth] No admin created. ADMIN_EMAIL belongs to an existing real account.",
    );
    return { created: false };
  }

  const admin: User = {
    id: `usr_admin_${randomUUID()}`,
    fullName: "TrustBridge Admin",
    email,
    role: "reviewer",
    businessId: null,
    realm: "real",
    createdAt: new Date().toISOString(),
  };

  try {
    await store.createUser(admin, await hashPassword(password));
    return { created: true };
  } catch {
    const raced = (await store.getUsers()).find(
      (user) => user.realm === "real" && user.role === "reviewer",
    );

    if (raced) {
      return { created: false };
    }

    console.warn(
      "[auth] No admin created. The real-realm admin could not be saved.",
    );
    return { created: false };
  }
}

export async function ensureAdminOnStartup(): Promise<void> {
  await ensureAdmin(demoStore);
}
