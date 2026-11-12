import { NextResponse } from "next/server";

import { setSessionCookie } from "@/lib/session";
import { authenticateRealUser, normalizeEmail } from "@/server/auth/accounts";
import {
  consumeRateLimit,
  loginRateLimitKey,
} from "@/server/auth/rate-limit";
import { clientIpFromHeaders } from "@/server/auth/security";
import { createSessionForUser } from "@/server/auth/sessions";
import { demoStore } from "@/server/store";

const INVALID_LOGIN =
  "Email or password is incorrect. Check both and try again.";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The login request was not valid. Reload the page and try again." },
      { status: 400 },
    );
  }

  const payload =
    typeof body === "object" && body !== null
      ? (body as { email?: unknown; password?: unknown })
      : {};

  if (
    typeof payload.email !== "string" ||
    typeof payload.password !== "string" ||
    payload.email.trim().length === 0 ||
    payload.password.length === 0
  ) {
    return NextResponse.json({ error: INVALID_LOGIN }, { status: 401 });
  }

  const ip = clientIpFromHeaders(request.headers, process.env);
  const limit = consumeRateLimit(
    loginRateLimitKey(ip, normalizeEmail(payload.email)),
  );

  if (!limit.ok) {
    return NextResponse.json(
      {
        error: "Too many login attempts. Wait 15 minutes and try again.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const user = await authenticateRealUser(
    demoStore,
    payload.email,
    payload.password,
  );

  if (!user) {
    return NextResponse.json({ error: INVALID_LOGIN }, { status: 401 });
  }

  const { token } = await createSessionForUser(demoStore, user);
  const response = NextResponse.json({ user });
  setSessionCookie(response, token);

  return response;
}
