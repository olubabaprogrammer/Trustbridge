import { NextResponse } from "next/server";

import { setSessionCookie } from "@/lib/session";
import { findDemoAccount } from "@/server/auth/accounts";
import { createSessionForUser } from "@/server/auth/sessions";
import { demoStore } from "@/server/store";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The demo login request was not valid. Reload the page and try again." },
      { status: 400 },
    );
  }

  const userId =
    typeof body === "object" && body !== null && "userId" in body
      ? (body as { userId?: unknown }).userId
      : undefined;

  if (typeof userId !== "string") {
    return NextResponse.json(
      { error: "Choose a demo account before continuing." },
      { status: 400 },
    );
  }

  const user = await findDemoAccount(demoStore, userId);

  if (!user) {
    return NextResponse.json(
      { error: "That demo account is not available. Reload the page and choose another." },
      { status: 404 },
    );
  }

  const { token } = await createSessionForUser(demoStore, user);
  const response = NextResponse.json({ user });
  setSessionCookie(response, token);

  return response;
}
