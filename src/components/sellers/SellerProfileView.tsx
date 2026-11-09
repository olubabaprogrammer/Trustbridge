"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getSellerProfile } from "@/api/sellers";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { SellerStatisticsCard } from "@/components/sellers/SellerStatisticsCard";
import { SellerVerificationCard } from "@/components/sellers/SellerVerificationCard";
import type { PublicSellerProfile } from "@/types/sellers";

type LoadState = "loading" | "ready" | "error" | "not_found";

export function SellerProfileView({
  businessId,
}: {
  businessId: string;
}) {
  const [profile, setProfile] = useState<PublicSellerProfile | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getSellerProfile(businessId)
      .then((data) => {
        if (cancelled) {
          return;
        }

        setProfile(data);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (error instanceof ApiError && error.status === 404) {
          setLoadState("not_found");
          setErrorMessage(
            "Business not found. Check the business id and try again.",
          );
          return;
        }

        setErrorMessage(
          "Try again. The seller profile could not load. Check your connection and retry.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [businessId, reloadToken]);

  if (loadState === "loading") {
    return (
      <PageContainer>
        <Card className="text-sm text-ink-700" role="status">
          Loading seller profile…
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "not_found" || loadState === "error") {
    return (
      <PageContainer width="narrow">
        <Card className="space-y-4 border-danger-600/30">
          <h1 className="text-xl font-semibold text-ink-900">
            Could not show this seller
          </h1>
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
            <Link
              href="/sellers"
              className={buttonStyles({ variant: "ghost" })}
            >
              Back to sellers
            </Link>
          </div>
        </Card>
      </PageContainer>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/sellers"
            className="text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            Back to sellers
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
            {profile.businessName}
          </h1>
          <p className="text-sm text-ink-700">
            {profile.location} · {profile.category}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="brand">Public seller profile</Badge>
            <Badge variant="warning">Simulated checks and payments</Badge>
          </div>
        </div>

        <Card padding="sm" className="space-y-1 bg-brand-50">
          <p className="text-sm font-semibold text-ink-900">
            {profile.memberSinceLabel}
          </p>
          <p className="text-xs text-ink-600">
            Account age, not a performance measure.
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <SellerStatisticsCard statistics={profile.statistics} />
        <SellerVerificationCard checks={profile.verification.checks} />
      </div>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-ink-900">
          How to read these numbers
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <h3 className="text-sm font-semibold text-ink-900">
              How they are calculated
            </h3>
            <p className="mt-1 text-sm leading-6 text-ink-700">
              {profile.explanations.calculations}
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink-900">
              Verification
            </h3>
            <p className="mt-1 text-sm leading-6 text-ink-700">
              {profile.explanations.verification}
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink-900">
              What they do not prove
            </h3>
            <p className="mt-1 text-sm leading-6 text-ink-700">
              {profile.explanations.limits}
            </p>
          </div>
        </div>
      </Card>
    </PageContainer>
  );
}
