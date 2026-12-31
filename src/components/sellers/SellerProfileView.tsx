"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getSellerProfile } from "@/api/sellers";
import {
  ActionLabel,
  Button,
  actionStyles,
  buttonStyles,
} from "@/components/ui/Button";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { SellerStatisticsCard } from "@/components/sellers/SellerStatisticsCard";
import { SellerVerificationCard } from "@/components/sellers/SellerVerificationCard";
import { RequestQuoteModal } from "@/components/sellers/RequestQuoteModal";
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
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getSellerProfile(businessId)
      .then((data) => {
        if (cancelled) return;
        setProfile(data);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;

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
      <PageContainer className="space-y-8 py-10 sm:py-14">
        <Skeleton className="h-10 w-3/5 max-w-md" />
        <SkeletonRows label="Loading seller profile…" rows={5} />
      </PageContainer>
    );
  }

  if (loadState === "not_found" || loadState === "error") {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <ErrorPanel
          title="Could not show this seller"
          headingLevel="h1"
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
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
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                Back to sellers
              </Link>
            </>
          }
        >
          {errorMessage}
        </ErrorPanel>
      </PageContainer>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <PageContainer className="space-y-10 py-10 sm:py-14">
      <PageHeader
        title={profile.businessName}
        back={{ href: "/sellers", label: "Back to sellers" }}
        actions={
          <button
            type="button"
            onClick={() => setIsQuoteModalOpen(true)}
            className={actionStyles()}
          >
            <ActionLabel>Contact &amp; Request Quote</ActionLabel>
          </button>
        }
      >
        <p>
          {profile.location} · {profile.category}
        </p>
        <p className="text-sm leading-6">
          <span className="font-medium text-ink-900">
            {profile.memberSinceLabel}
          </span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>Account age, not a performance measure.</span>
        </p>
      </PageHeader>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        <div className="min-w-0 lg:col-span-8">
          <SellerStatisticsCard statistics={profile.statistics} />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <SellerVerificationCard checks={profile.verification.checks} />
        </div>
      </div>

      <section className="space-y-5 border-t border-line pt-8">
        <h2 className="text-xl font-medium tracking-[-0.03em] text-ink-900">
          How to read these numbers
        </h2>
        <dl className="space-y-5 text-sm leading-6">
          {[
            ["How they are calculated", profile.explanations.calculations],
            ["Verification", profile.explanations.verification],
            ["What they do not prove", profile.explanations.limits],
          ].map(([term, detail]) => (
            <div
              key={term}
              className="grid gap-x-8 gap-y-1 sm:grid-cols-[14rem_minmax(0,42rem)]"
            >
              <dt className="font-medium text-ink-900">{term}</dt>
              <dd className="text-ink-600">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <RequestQuoteModal
        isOpen={isQuoteModalOpen}
        onClose={() => setIsQuoteModalOpen(false)}
        businessId={businessId}
        businessName={profile.businessName}
      />
    </PageContainer>
  );
}
