import { NextResponse } from "next/server";

import {
  clearLegacyDemoCookie,
  clearSessionCookie,
  getSessionToken,
} from "@/lib/session";
import { deleteSessionToken } from "@/server/auth/sessions";
import { demoStore } from "@/server/store";

export async function POST() {
  const token = await getSessionToken();
  await deleteSessionToken(demoStore, token);

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  clearLegacyDemoCookie(response);

  return response;
}
