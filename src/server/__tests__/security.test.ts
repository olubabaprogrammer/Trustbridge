import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "@/proxy";
import {
  clientIpFromHeaders,
  isSameOriginAllowed,
  securityConfigError,
} from "@/server/auth/security";
import {
  consumeRateLimit,
  resetRateLimitsForTests,
} from "@/server/auth/rate-limit";

describe("origin checks", () => {
  it("accepts a matching origin and rejects a cross-origin POST", () => {
    expect(
      isSameOriginAllowed({
        origin: "https://trustbridge.example",
        secFetchSite: null,
        requestOrigin: "https://trustbridge.example",
        env: {
          NODE_ENV: "production",
          APP_ORIGIN: "https://trustbridge.example",
          TRUST_PROXY: "1",
        },
      }),
    ).toBe(true);

    const blocked = proxy(
      new NextRequest("https://trustbridge.example/api/orders", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );

    expect(blocked.status).toBe(403);
  });

  it("uses Sec-Fetch-Site when Origin is missing", () => {
    expect(
      isSameOriginAllowed({
        origin: null,
        secFetchSite: "same-origin",
        requestOrigin: "http://localhost:3000",
        env: {},
      }),
    ).toBe(true);
    expect(
      isSameOriginAllowed({
        origin: null,
        secFetchSite: "cross-site",
        requestOrigin: "http://localhost:3000",
        env: {},
      }),
    ).toBe(false);
  });

  it("exempts the signed payment webhook", () => {
    const response = proxy(
      new NextRequest("http://localhost/api/payments/events", {
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("security configuration", () => {
  it("requires APP_ORIGIN and TRUST_PROXY in production", () => {
    expect(securityConfigError({ NODE_ENV: "production" })).toContain(
      "APP_ORIGIN",
    );
    expect(
      securityConfigError({
        NODE_ENV: "production",
        APP_ORIGIN: "https://trustbridge.example",
      }),
    ).toContain("TRUST_PROXY");
    expect(
      securityConfigError({
        NODE_ENV: "production",
        APP_ORIGIN: "https://trustbridge.example",
        TRUST_PROXY: "1",
      }),
    ).toBeNull();
  });

  it("ignores a spoofed X-Forwarded-For when TRUST_PROXY=0", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.9" });

    expect(clientIpFromHeaders(headers, { TRUST_PROXY: "0" })).toBeNull();
    expect(clientIpFromHeaders(headers, { TRUST_PROXY: "1" })).toBe(
      "203.0.113.9",
    );
  });
});

describe("in-memory rate limiter", () => {
  it("trips after five attempts and recovers after the window", () => {
    resetRateLimitsForTests();
    const now = 1_000_000;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(consumeRateLimit("test-key", now).ok).toBe(true);
    }

    const blocked = consumeRateLimit("test-key", now);
    expect(blocked.ok).toBe(false);
    expect(consumeRateLimit("test-key", now + 15 * 60 * 1000).ok).toBe(true);
  });
});
