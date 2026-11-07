import { fetchJson, postJson } from "@/api/client";
import type { User } from "@/types";

export async function getSession(): Promise<User | null> {
  const data = await fetchJson<{ user: User | null }>("/api/session");
  return data.user;
}

// MOVE TO BACKEND (replace with real auth in Block 10): demo-only login.
export async function demoLogin(userId: string): Promise<User> {
  const data = await postJson<{ user: User }>("/api/demo-login", { userId });
  return data.user;
}

export async function demoLogout(): Promise<void> {
  await postJson<{ ok: true }>("/api/demo-logout");
}
