import { fetchJson, postJson } from "@/api/client";
import type { User } from "@/types";

export const SESSION_TIMEOUT_MS = 8000;

type GetSessionOptions = {
  timeoutMs?: number;
};

export async function getSession({
  timeoutMs = SESSION_TIMEOUT_MS,
}: GetSessionOptions = {}): Promise<User | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const data = await fetchJson<{ user: User | null }>("/api/session", {
      signal: controller.signal,
    });
    return data.user;
  } finally {
    clearTimeout(timeoutId);
  }
}

// MOVE TO BACKEND (replace with real auth in Block 10): demo-only login.
export async function demoLogin(userId: string): Promise<User> {
  const data = await postJson<{ user: User }>("/api/demo-login", { userId });
  return data.user;
}

export async function demoLogout(): Promise<void> {
  await postJson<{ ok: true }>("/api/demo-logout");
}
