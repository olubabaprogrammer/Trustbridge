import { NextResponse } from "next/server";
import {
  DEMO_SESSION_MAX_AGE_SECONDS,
  DEMO_USER_COOKIE,
  findDemoUser,
} from "@/lib/demoSession";

// MOVE TO BACKEND (replace with real auth in Block 10): demo login accepts a
// user ID with no password or verification. Never use this pattern in production.
export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const userId =
    typeof body === "object" && body !== null && "userId" in body
      ? (body as { userId?: unknown }).userId
      : undefined;

  if (typeof userId !== "string") {
    return NextResponse.json(
      { error: "A demo user ID is required." },
      { status: 400 },
    );
  }

  const user = await findDemoUser(userId);

  if (!user) {
    return NextResponse.json(
      { error: "That demo user does not exist." },
      { status: 404 },
    );
  }

  const response = NextResponse.json({ user });

  response.cookies.set(DEMO_USER_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: DEMO_SESSION_MAX_AGE_SECONDS,
  });

  return response;
}
