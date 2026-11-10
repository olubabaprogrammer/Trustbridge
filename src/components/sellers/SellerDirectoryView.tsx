"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSellers } from "@/api/sellers";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import type { PublicSellerProfile } from "@/types/sellers";

type LoadState = "loading" | "ready" | "error";

export function SellerDirectoryView() {
  const [sellers, setSellers] = useState<PublicSellerProfile[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getSellers()
      .then((data) => {
        if (cancelled) {
          return;
        }

        setSellers(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (cancelled) {
          return;
        }

        setErrorMessage(
          "Try again. The seller directory could not load. Check your connection and retry.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  return (
    <PageContainer className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-medium text-brand-600">
          Public seller directory
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
          Sellers on TrustBridge
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-ink-700">
          Browse simulated verification checks and buyer-confirmed track
          records. These pages need no login. All payments and checks are
          simulated demo data.
        </p>
      </div>

      {loadState === "loading" ? (
        <Card className="text-sm text-ink-700" role="status">
          Loading sellers…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card className="space-y-4 border-danger-600/30">
          <p className="text-sm text-ink-700">{errorMessage}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setLoadState("loading");
                setErrorMessage(null);
                setReloadToken((token) => token + 1);
              }}
            >
              Try again
            </Button>
            <Link href="/" className={buttonStyles({ variant: "ghost" })}>
              Back home
            </Link>
          </div>
        </Card>
      ) : null}

      {loadState === "ready" ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sellers.map((seller) => {
            const verified = seller.verification.checks.filter(
              (check) => check.status === "demo_verified",
            ).length;

            return (
              <li key={seller.businessId}>
                <Card className="flex h-full flex-col gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-ink-900">
                        {seller.businessName}
                      </h2>
                      <Badge variant="warning">Simulated checks</Badge>
                    </div>
                    <p className="text-sm text-ink-700">
                      {seller.location} · {seller.category}
                    </p>
                    <p className="text-sm text-ink-700">
                      {verified} of {seller.verification.checks.length}{" "}
                      simulated checks verified.
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-line pt-4 text-sm text-ink-700">
                    <p>{seller.statistics.summaries.completedOrders}</p>
                    <p>{seller.statistics.summaries.onTime}</p>
                    {seller.statistics.smallSampleMessage ? (
                      <p className="font-medium text-warning-700">
                        {seller.statistics.smallSampleMessage}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-auto">
                    <Link
                      href={`/sellers/${seller.businessId}`}
                      className={buttonStyles({ size: "sm" })}
                    >
                      View profile
                    </Link>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : null}
    </PageContainer>
  );
}
