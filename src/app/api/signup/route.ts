import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { hashPassword, passwordLengthError } from "@/lib/password";
import { setSessionCookie } from "@/lib/session";
import { normalizeEmail } from "@/server/auth/accounts";
import {
  consumeRateLimit,
  signupRateLimitKey,
} from "@/server/auth/rate-limit";
import { clientIpFromHeaders } from "@/server/auth/security";
import { createSessionForUser } from "@/server/auth/sessions";
import { demoStore } from "@/server/store";
import type { User } from "@/types";

type FieldErrors = Record<string, { code: string; message: string }>;

const SIGNUP_ROLES = ["buyer", "seller"] as const;
type SignupRole = (typeof SIGNUP_ROLES)[number];

function field(code: string, message: string) {
  return { code, message };
}

function optionalText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The signup request was not valid. Reload the page and try again." },
      { status: 400 },
    );
  }

  const payload =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};

  const fullName = optionalText(payload.fullName);
  const email = normalizeEmail(optionalText(payload.email));
  const password = typeof payload.password === "string" ? payload.password : "";
  const role = optionalText(payload.role);
  const businessName = optionalText(payload.businessName);
  const category = optionalText(payload.category);
  const location = optionalText(payload.location);
  const description = optionalText(payload.description);
  const errors: FieldErrors = {};
  const ip = clientIpFromHeaders(request.headers, process.env);
  const limit = consumeRateLimit(
    signupRateLimitKey(ip, email || "unknown"),
  );

  if (!limit.ok) {
    return NextResponse.json(
      {
        error: "Too many signup attempts. Wait 15 minutes and try again.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  if (!fullName) {
    errors.fullName = field("REQUIRED", "Your name is required. Enter the name you want shown.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    errors.email = field("INVALID_EMAIL", "Enter a valid email address.");
  }

  const passwordError = passwordLengthError(password);

  if (passwordError) {
    errors.password = field("INVALID_PASSWORD", passwordError);
  }

  if (!SIGNUP_ROLES.includes(role as SignupRole)) {
    errors.role = field(
      "INVALID_ROLE",
      "Choose buyer or seller. Reviewer and admin accounts cannot be created here.",
    );
  }

  if (role === "seller") {
    if (!businessName) {
      errors.businessName = field(
        "REQUIRED",
        "Business name is required. Enter the public business name.",
      );
    }

    if (category !== "fashion") {
      errors.category = field(
        "INVALID_CATEGORY",
        "Choose a category. Fashion is the only category available.",
      );
    }

    if (!location) {
      errors.location = field(
        "REQUIRED",
        "Location is required. Enter the public business location.",
      );
    }

    if (!description) {
      errors.description = field(
        "REQUIRED",
        "Business description is required. Add a short public description.",
      );
    }
  }

  if (Object.keys(errors).length > 0) {
    const count = Object.keys(errors).length;

    return NextResponse.json(
      {
        error: `Fix ${count} ${count === 1 ? "field" : "fields"} before creating your account.`,
        code: "VALIDATION_FAILED",
        fieldErrors: errors,
      },
      { status: 400 },
    );
  }

  const existing = await demoStore.getUserByEmail(email, "real");

  if (existing) {
    return NextResponse.json(
      {
        error: "An account with this email already exists. Log in instead.",
        code: "EMAIL_TAKEN",
        fieldErrors: {
          email: field(
            "EMAIL_TAKEN",
            "An account with this email already exists. Log in instead.",
          ),
        },
      },
      { status: 409 },
    );
  }

  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();
  const userId = `usr_${randomUUID()}`;
  const businessId = role === "seller" ? `biz_${randomUUID()}` : null;

  try {
    const user = await demoStore.transaction(async (tx) => {
      const created = await tx.createUser(
        {
          id: userId,
          fullName,
          email,
          role: role as SignupRole,
          businessId: null,
          realm: "real",
          createdAt: now,
        },
        passwordHash,
      );

      if (role === "seller" && businessId) {
        await tx.createBusiness({
          id: businessId,
          ownerId: created.id,
          name: businessName,
          category: "fashion",
          description,
          location,
          realm: "real",
        });
        await tx.setUserBusinessId(created.id, businessId);
      }

      return { ...created, businessId } satisfies User;
    });
    const { token } = await createSessionForUser(demoStore, user);
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, token);

    return response;
  } catch {
    const taken = await demoStore.getUserByEmail(email, "real");

    if (taken) {
      return NextResponse.json(
        {
          error: "An account with this email already exists. Log in instead.",
          code: "EMAIL_TAKEN",
          fieldErrors: {
            email: field(
              "EMAIL_TAKEN",
              "An account with this email already exists. Log in instead.",
            ),
          },
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        error:
          "The account could not be created. Check the details and try again.",
        code: "SIGNUP_FAILED",
      },
      { status: 500 },
    );
  }
}
