import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
  resolveSessionToken,
} from "@/server/auth/sessions";
import { demoStore } from "@/server/store";
import type { User } from "@/types";

export { SESSION_COOKIE, SESSION_MAX_AGE_MS };

function secureCookiesEnabled(): boolean {
  const insecureForE2E =
    process.env.E2E === "1" && process.env.ALLOW_INSECURE_COOKIES === "1";

  return process.env.NODE_ENV === "production" && !insecureForE2E;
}

export async function getSessionUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  return resolveSessionToken(demoStore, token);
}

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    path: "/",
    maxAge: Math.floor(SESSION_MAX_AGE_MS / 1000),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    path: "/",
    maxAge: 0,
  });
}

export function clearLegacyDemoCookie(response: NextResponse): void {
  response.cookies.set("demoUserId", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    path: "/",
    maxAge: 0,
  });
}
