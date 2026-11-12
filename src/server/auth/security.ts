type SecurityEnv = {
  NODE_ENV?: string;
  APP_ORIGIN?: string;
  TRUST_PROXY?: string;
};

export function securityConfigError(env: SecurityEnv): string | null {
  if (env.NODE_ENV !== "production") {
    return null;
  }

  const origin = env.APP_ORIGIN?.trim();

  if (!origin) {
    return "APP_ORIGIN is required in production.";
  }

  try {
    new URL(origin);
  } catch {
    return "APP_ORIGIN must be an absolute URL in production.";
  }

  if (env.TRUST_PROXY !== "0" && env.TRUST_PROXY !== "1") {
    return "TRUST_PROXY is required in production and must be 0 or 1.";
  }

  return null;
}

export function assertSecurityConfigOrExit(): void {
  const error = securityConfigError(process.env);

  if (error) {
    console.error(`[security] ${error}`);
    process.exit(1);
  }
}

type OriginCheckInput = {
  origin: string | null;
  secFetchSite: string | null;
  requestOrigin: string;
  env: SecurityEnv;
};

export function isSameOriginAllowed(input: OriginCheckInput): boolean {
  const configured = input.env.APP_ORIGIN?.trim();
  const expected =
    input.env.NODE_ENV === "production"
      ? configured
      : configured || input.requestOrigin;

  if (!expected) {
    return false;
  }

  if (input.origin) {
    return input.origin === expected;
  }

  return input.secFetchSite === "same-origin";
}

export function clientIpFromHeaders(
  headers: Headers,
  env: SecurityEnv,
): string | null {
  if (env.TRUST_PROXY !== "1") {
    return null;
  }

  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();

  return first || null;
}
