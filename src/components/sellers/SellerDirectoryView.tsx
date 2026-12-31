"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
import { getSellers } from "@/api/sellers";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import type { PublicSellerProfile } from "@/types/sellers";

type LoadState = "loading" | "ready" | "error";

export function SellerDirectoryView() {
  const { user } = useCurrentUser();
  const [sellers, setSellers] = useState<PublicSellerProfile[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [activeTab, setActiveTab] = useState<"real" | "demo">(
    user?.realm === "demo" ? "demo" : "real",
  );
  const [lastRealm, setLastRealm] = useState(user?.realm);

  if (user?.realm && user.realm !== lastRealm) {
    setLastRealm(user.realm);
    const nextTab = user.realm === "demo" ? "demo" : "real";
    if (nextTab !== activeTab) {
      setActiveTab(nextTab);
      setLoadState("loading");
    }
  }

  useEffect(() => {
    let cancelled = false;

    getSellers(activeTab)
      .then((data) => {
        if (cancelled) return;
        setSellers(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMessage(
          "Try again. The seller directory could not load. Check your connection and retry.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, reloadToken]);

  function selectTab(tab: "real" | "demo") {
    if (activeTab !== tab) {
      setLoadState("loading");
      setActiveTab(tab);
    }
  }

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <PageHeader
        title={
          <>
            Sellers on{" "}
            <span className="font-serif text-[1.18em] italic leading-none tracking-[-0.02em] text-brand-700">
              TrustBridge
            </span>
          </>
        }
        actions={
          <div className="inline-flex rounded-full border border-field bg-surface p-1">
            {(["real", "demo"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={activeTab === tab}
                onClick={() => selectTab(tab)}
                className={cn(
                  "relative min-h-9 rounded-full px-4 text-sm font-medium transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                  activeTab === tab
                    ? "bg-ink-700 text-white"
                    : "text-ink-700 hover:bg-surface-card hover:text-ink-900",
                )}
              >
                {tab === "real" ? "Real Sellers" : "Demo Sellers"}
              </button>
            ))}
          </div>
        }
      >
        <p>
          {activeTab === "real"
            ? "Browse registered sellers and makers on TrustBridge."
            : "Browse simulated demo sellers with mock verification and track records."}
        </p>
      </PageHeader>

      {loadState === "loading" ? (
        <SkeletonRows label="Loading sellers…" />
      ) : null}

      {loadState === "error" ? (
        <ErrorPanel
          title="The sellers could not load"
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
                href="/"
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                Back home
              </Link>
            </>
          }
        >
          {errorMessage}
        </ErrorPanel>
      ) : null}

      {loadState === "ready" && sellers.length === 0 ? (
        <div className="space-y-2 rounded-[28px] border border-line bg-surface p-6 sm:p-8">
          <p className="text-lg font-medium tracking-[-0.02em] text-ink-900">
            No {activeTab === "real" ? "real" : "demo"} sellers found
          </p>
          <p className="max-w-md text-sm leading-6 text-ink-600">
            {activeTab === "real"
              ? "No real sellers have registered yet. Switch to Demo Sellers above to look around."
              : "No demo sellers found."}
          </p>
        </div>
      ) : null}

      {loadState === "ready" && sellers.length > 0 ? (
        <ul className="divide-y divide-line overflow-hidden rounded-[28px] border border-line bg-surface">
          {sellers.map((seller) => {
            const verified = seller.verification.checks.filter(
              (check) => check.status === "demo_verified",
            ).length;

            return (
              <li key={seller.businessId}>
                <article className="relative grid gap-x-8 gap-y-4 px-5 py-6 transition-colors hover:bg-surface-card sm:px-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto] md:items-center">
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900 [overflow-wrap:anywhere]">
                      {seller.businessName}
                    </h2>
                    <p className="text-sm text-ink-600">
                      {seller.location} · {seller.category}
                    </p>
                    <p className="text-sm text-ink-600">
                      {seller.realm === "demo"
                        ? `${verified} of ${seller.verification.checks.length} simulated checks verified`
                        : "Registered seller"}
                    </p>
                  </div>

                  <div className="min-w-0 space-y-1 text-sm leading-6 text-ink-700">
                    <p className="font-medium text-ink-900">
                      {seller.statistics.summaries.completedOrders}
                    </p>
                    <p>{seller.statistics.summaries.onTime}</p>
                    {seller.statistics.smallSampleMessage ? (
                      <p className="text-warning-700">
                        {seller.statistics.smallSampleMessage}
                      </p>
                    ) : null}
                  </div>

                  {/* Stretched so the whole row opens the profile. */}
                  <Link
                    href={`/sellers/${seller.businessId}`}
                    aria-label={`View profile: ${seller.businessName}`}
                    className="inline-flex items-center gap-3 justify-self-start text-sm font-medium text-ink-900 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-brand-600"
                  >
                    View profile
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mint">
                      <UpRightArrow className="h-2.5 w-2.5" />
                    </span>
                  </Link>
                </article>
              </li>
            );
          })}
        </ul>
      ) : null}
    </PageContainer>
  );
}
