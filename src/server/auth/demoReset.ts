import type { Repository } from "@/server/repository/types";

export const DEMO_RESET_COOLDOWN_MS = 10 * 60 * 1000;

let lastResetAt = 0;

export function resetDemoCooldownForTests(): void {
  lastResetAt = 0;
}

export async function resetDemoRealmWithCooldown(
  store: Repository,
  nowMs: number = Date.now(),
): Promise<
  { ok: true } | { ok: false; retryAfterSeconds: number }
> {
  const remaining = lastResetAt + DEMO_RESET_COOLDOWN_MS - nowMs;

  if (remaining > 0) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil(remaining / 1000)),
    };
  }

  lastResetAt = nowMs;

  try {
    await store.resetDemoRealm(new Date(nowMs).toISOString());
    return { ok: true };
  } catch (error) {
    lastResetAt = 0;
    throw error;
  }
}
