"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
import { ApiError } from "@/api/client";
import { getSellerProfile } from "@/api/sellers";
import { Button, buttonStyles } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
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
      <PageContainer className="py-10 sm:py-14">
        <div
          className="rounded-[28px] border border-line bg-surface p-8 text-xs text-ink-500"
          role="status"
        >
          Loading seller profile…
        </div>
      </PageContainer>
    );
  }

  if (loadState === "not_found" || loadState === "error") {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <div className="space-y-4 rounded-[28px] border border-line bg-surface p-8">
          <h1 className="text-xl font-medium tracking-[-0.02em] text-ink-900">
            Could not show this seller
          </h1>
          <p className="text-xs text-ink-600">{errorMessage}</p>
          <div className="flex flex-wrap gap-2">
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
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <PageContainer className="py-10 sm:py-14 space-y-10">
      {/* 1. Profile Header */}
      <header className="flex flex-col gap-6 border-b border-line pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-3">
          <Link
            href="/sellers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-500 transition-colors hover:text-ink-900"
          >
            ← Back to sellers
          </Link>

          <div className="space-y-1.5">
            <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
              {profile.businessName}
            </h1>
            <p className="text-sm text-ink-600">
              {profile.location} · {profile.category}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-ink-500">
            <span>{profile.memberSinceLabel}</span>
            <span>·</span>
            <span>Account age, not a performance measure.</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => setIsQuoteModalOpen(true)}
            className="group inline-flex items-center gap-2.5 rounded-full bg-ink-900 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-ink-700 active:scale-[0.98]"
          >
            <span>Contact &amp; Request Quote</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15">
              <UpRightArrow className="h-2.5 w-2.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>
        </div>
      </header>

      {/* 2. Main Category Columns: Performance & Verification */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          <SellerStatisticsCard statistics={profile.statistics} />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <SellerVerificationCard checks={profile.verification.checks} />
        </div>
      </div>

      {/* 3. Reading Guide */}
      <section className="space-y-6 rounded-[28px] border border-line bg-surface p-6 sm:p-8">
        <h2 className="border-b border-line pb-4 text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
          How to read these numbers
        </h2>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-ink-900">
              How they are calculated
            </h3>
            <p className="text-xs leading-relaxed text-ink-600">
              {profile.explanations.calculations}
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-ink-900">Verification</h3>
            <p className="text-xs leading-relaxed text-ink-600">
              {profile.explanations.verification}
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-ink-900">
              What they do not prove
            </h3>
            <p className="text-xs leading-relaxed text-ink-600">
              {profile.explanations.limits}
            </p>
          </div>
        </div>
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
