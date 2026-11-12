export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RATE_LIMIT_ATTEMPTS = 5;

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

export function consumeRateLimit(
  key: string,
  nowMs: number = Date.now(),
  limit: number = RATE_LIMIT_ATTEMPTS,
  windowMs: number = RATE_LIMIT_WINDOW_MS,
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const current = buckets.get(key);

  if (!current || current.resetAt <= nowMs) {
    buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
    return { ok: true };
  }

  if (current.count >= limit) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((current.resetAt - nowMs) / 1000),
      ),
    };
  }

  current.count += 1;
  return { ok: true };
}

export function loginRateLimitKey(
  ip: string | null,
  email: string,
): string {
  return ip ? `login:${ip}:${email}` : `login:email:${email}`;
}

export function signupRateLimitKey(
  ip: string | null,
  email: string,
): string {
  return ip ? `signup:${ip}:${email}` : `signup:email:${email}`;
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
