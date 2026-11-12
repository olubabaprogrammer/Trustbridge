import { getSessionUser } from "@/lib/session";
import { resetDemoRealmWithCooldown } from "@/server/auth/demoReset";
import { demoStore } from "@/server/store";

export async function POST() {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      {
        error: "Sign in to a demo account first, then reset the demo.",
        code: "UNAUTHENTICATED",
      },
      { status: 401 },
    );
  }

  if (user.realm !== "demo") {
    return Response.json(
      {
        error:
          "Only a demo session can reset demo data. Switch to a demo account first.",
        code: "DEMO_ONLY",
      },
      { status: 403 },
    );
  }

  const result = await resetDemoRealmWithCooldown(demoStore);

  if (!result.ok) {
    const minutes = Math.ceil(result.retryAfterSeconds / 60);

    return Response.json(
      {
        error: `Demo data was reset recently. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        code: "DEMO_RESET_COOLDOWN",
      },
      {
        status: 429,
        headers: { "Retry-After": String(result.retryAfterSeconds) },
      },
    );
  }

  return Response.json({ ok: true });
}
