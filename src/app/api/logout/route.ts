import { NextResponse } from "next/server";

import { clearSessionCookie, getSessionToken } from "@/lib/session";
import { deleteSessionToken } from "@/server/auth/sessions";
import { demoStore } from "@/server/store";

export async function POST() {
  const token = await getSessionToken();
  await deleteSessionToken(demoStore, token);

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);

  return response;
}
