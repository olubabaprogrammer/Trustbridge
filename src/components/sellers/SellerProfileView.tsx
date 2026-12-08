"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { ApiError } from "@/api/client";
import { getSellerProfile } from "@/api/sellers";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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
      <PageContainer className="pt-6">
        <Card tone="dark" className="p-6 text-xs font-mono text-ink-600" role="status">
          Loading seller profile…
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "not_found" || loadState === "error") {
    return (
      <PageContainer width="narrow" className="pt-6">
        <Card tone="dark" className="p-6 space-y-4 border-danger-600/30">
          <h1 className="text-xl font-mono font-bold text-white">
            Could not show this seller
          </h1>
          <p className="text-xs font-mono text-danger-600">{errorMessage}</p>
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
        </Card>
      </PageContainer>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <PageContainer className="space-y-6 pt-6">
      {/* Profile Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-white/10">
        <div className="space-y-2">
          <Link
            href="/sellers"
            className="text-xs font-mono font-medium text-accent-orange hover:underline inline-flex items-center gap-1"
          >
            ← Back to sellers
          </Link>
          <h1 className="text-3xl font-mono font-bold tracking-tight text-white uppercase">
            {profile.businessName}
          </h1>
          <p className="text-xs sm:text-sm font-mono text-ink-600">
            {profile.location} · {profile.category}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="brand">Public seller profile</Badge>
            <Badge variant="warning">Simulated checks and payments</Badge>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
          <Button
            size="md"
            variant="white"
            onClick={() => setIsQuoteModalOpen(true)}
            showArrow
            arrowBg="orange"
          >
            Contact & Request Quote
          </Button>

          <Card tone="inner" className="p-3 space-y-0.5 rounded-xl border border-black/5 bg-inner-card">
            <p className="text-xs font-mono font-bold text-black">
              {profile.memberSinceLabel}
            </p>
            <p className="text-[10px] font-mono text-black/60">
              Account age, not a performance measure.
            </p>
          </Card>
        </div>
      </div>

      {/* Grid: Statistics & Verification */}
      <div className="grid gap-2 sm:gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <SellerStatisticsCard statistics={profile.statistics} />
        <SellerVerificationCard checks={profile.verification.checks} />
      </div>

      {/* Editorial Explanations Card */}
      <Card tone="dark" className="p-6 space-y-4 bg-surface-card border border-white/10 rounded-2xl">
        <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-white">
          How to read these numbers
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1">
            <h3 className="text-xs font-mono font-semibold text-accent-orange">
              How they are calculated
            </h3>
            <p className="text-xs font-mono leading-relaxed text-ink-600">
              {profile.explanations.calculations}
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-mono font-semibold text-accent-orange">
              Verification
            </h3>
            <p className="text-xs font-mono leading-relaxed text-ink-600">
              {profile.explanations.verification}
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-mono font-semibold text-accent-orange">
              What they do not prove
            </h3>
            <p className="text-xs font-mono leading-relaxed text-ink-600">
              {profile.explanations.limits}
            </p>
          </div>
        </div>
      </Card>

      <RequestQuoteModal
        isOpen={isQuoteModalOpen}
        onClose={() => setIsQuoteModalOpen(false)}
        businessId={businessId}
        businessName={profile.businessName}
      />
    </PageContainer>
  );
}
