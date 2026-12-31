"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getSellerProfile } from "@/api/sellers";
import { UpRightArrow } from "@/components/landing/Icons";
import { Button, buttonStyles } from "@/components/ui/Button";
import { CutCard } from "@/components/ui/CutCard";
import {
  BackLink,
  DisplayTitle,
  TitleAccent,
} from "@/components/ui/DisplayTitle";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { OpenRowsSkeleton, Skeleton } from "@/components/ui/Skeleton";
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
      <PageContainer>
        <Skeleton className="mb-14 h-10 w-3/5 max-w-lg lg:h-16" />
        <OpenRowsSkeleton label="Loading seller profile…" rows={4} />
      </PageContainer>
    );
  }

  if (loadState === "not_found" || loadState === "error") {
    return (
      <PageContainer>
        <ErrorPanel
          className="max-w-3xl"
          title="Could not show this seller"
          headingLevel="h1"
          actions={
            <>
              <Button
                variant="outline"
                size="lg"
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
                className={buttonStyles({ variant: "ghost", size: "lg" })}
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
    <PageContainer>
      <header>
        <BackLink href="/sellers">Back to sellers</BackLink>
        <DisplayTitle>
          <TitleAccent>{profile.businessName}</TitleAccent>
        </DisplayTitle>
        <p className="mt-3 text-base leading-6 text-ink-700 lg:mt-5 lg:text-lg">
          {profile.location} · {profile.category}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-5 text-base leading-6 text-ink-600">
          <span>{profile.memberSinceLabel}</span>
          <span>Account age, not a performance measure.</span>
        </p>
      </header>

      {/* The quote card comes first on phones and heads the side column on
          wide screens, beside the track record. */}
      <div className="mt-8 grid gap-x-16 gap-y-14 lg:mt-14 xl:grid-cols-12 xl:grid-rows-[auto_1fr]">
        <div className="xl:col-span-4 xl:col-start-9 xl:row-start-1">
          <button
            type="button"
            onClick={() => setIsQuoteModalOpen(true)}
            className="group block w-full rounded-[28px] text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
          >
            <CutCard tone="mint" className="lg:min-h-[264px]!">
              <span className="block text-balance text-[26px] leading-[1.1] tracking-[-0.03em] text-ink-900 lg:text-[32px]">
                Contact &amp; Request Quote
              </span>
              <span className="mt-3 block max-w-[17rem] text-base leading-6 text-ink-700">
                Say what you want made, your budget and your date.
              </span>
              <span className="absolute bottom-5 right-5 flex h-12 w-12 items-center justify-center rounded-full bg-ink-700 text-white transition-transform duration-200 group-hover:scale-[1.08] motion-reduce:transition-none motion-reduce:group-hover:scale-100 lg:bottom-7 lg:right-7">
                <UpRightArrow className="h-3.5 w-3.5" />
              </span>
            </CutCard>
          </button>
        </div>

        <div className="min-w-0 xl:col-span-8 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <SellerStatisticsCard statistics={profile.statistics} />
        </div>
        <div className="min-w-0 xl:col-span-4 xl:col-start-9 xl:row-start-2">
          <SellerVerificationCard checks={profile.verification.checks} />
        </div>
      </div>

      <section className="mt-16 lg:mt-24">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
          How to read these numbers
        </h2>
        <dl className="mt-6 grid gap-x-16 gap-y-8 border-t border-line pt-6 lg:grid-cols-3">
          {[
            ["How they are calculated", profile.explanations.calculations],
            ["Verification", profile.explanations.verification],
            ["What they do not prove", profile.explanations.limits],
          ].map(([term, detail]) => (
            <div key={term}>
              <dt className="text-base font-medium text-ink-900">{term}</dt>
              <dd className="mt-2 max-w-[65ch] text-pretty text-base leading-6 text-ink-600">
                {detail}
              </dd>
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
