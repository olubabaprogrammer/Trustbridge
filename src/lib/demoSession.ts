import { cookies } from "next/headers";
import { demoStore } from "@/server/store";
import type { User } from "@/types";

export const DEMO_USER_COOKIE = "demoUserId";
export const DEMO_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

// MOVE TO BACKEND (replace with real auth in Block 10): this cookie only stores
// a demo user ID. It is unsigned and must never be trusted as real identity.
export async function getDemoUser(): Promise<User | null> {
  const userId = (await cookies()).get(DEMO_USER_COOKIE)?.value;

  if (!userId) {
    return null;
  }

  return (await demoStore.getUsers()).find((user) => user.id === userId) ?? null;
}

export async function findDemoUser(userId: string): Promise<User | null> {
  return (await demoStore.getUsers()).find((user) => user.id === userId) ?? null;
}
