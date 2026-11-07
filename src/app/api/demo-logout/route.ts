import { NextResponse } from "next/server";
import { DEMO_USER_COOKIE } from "@/lib/demoSession";

export async function POST() {
  const response = NextResponse.json({ ok: true });

  response.cookies.delete(DEMO_USER_COOKIE);

  return response;
}
