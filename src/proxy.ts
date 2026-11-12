import { NextResponse, type NextRequest } from "next/server";

import { isSameOriginAllowed } from "@/server/auth/security";

const STATE_CHANGING = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export function proxy(request: NextRequest) {
  if (!STATE_CHANGING.has(request.method.toUpperCase())) {
    return NextResponse.next();
  }

  if (request.nextUrl.pathname === "/api/payments/events") {
    return NextResponse.next();
  }

  if (
    !isSameOriginAllowed({
      origin: request.headers.get("origin"),
      secFetchSite: request.headers.get("sec-fetch-site"),
      requestOrigin: request.nextUrl.origin,
      env: process.env,
    })
  ) {
    return NextResponse.json(
      {
        error:
          "The request did not come from TrustBridge. Reload the page and try again.",
        code: "CROSS_ORIGIN_BLOCKED",
      },
      { status: 403 },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
