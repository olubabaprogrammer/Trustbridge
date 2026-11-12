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

export async function login(email: string, password: string): Promise<User> {
  const data = await postJson<{ user: User }>("/api/login", {
    email,
    password,
  });
  return data.user;
}

export type SignupInput = {
  fullName: string;
  email: string;
  password: string;
  role: "buyer" | "seller";
  businessName?: string;
  category?: string;
  location?: string;
  description?: string;
};

export async function signup(input: SignupInput): Promise<User> {
  const data = await postJson<{ user: User }>("/api/signup", input);
  return data.user;
}

export async function demoLogin(userId: string): Promise<User> {
  const data = await postJson<{ user: User }>("/api/demo-login", { userId });
  return data.user;
}

export async function logout(): Promise<void> {
  await postJson<{ ok: true }>("/api/logout");
}

export async function resetDemo(): Promise<void> {
  await postJson<{ ok: true }>("/api/demo/reset");
}
