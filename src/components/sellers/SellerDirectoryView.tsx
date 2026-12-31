"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
import { getSellers } from "@/api/sellers";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { OnTimeBar } from "@/components/sellers/OnTimeBar";
import { Button, buttonStyles } from "@/components/ui/Button";
import { CutCard } from "@/components/ui/CutCard";
import {
  DisplayTitle,
  TitleAccent,
} from "@/components/ui/DisplayTitle";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { OpenRowsSkeleton } from "@/components/ui/Skeleton";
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
    <PageContainer>
      <header className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="min-w-0">
          <DisplayTitle>
            Sellers on <TitleAccent>TrustBridge</TitleAccent>
          </DisplayTitle>
          <p className="mt-3 max-w-xl text-pretty text-base leading-6 text-ink-600 lg:mt-5 lg:text-lg lg:leading-7">
            {activeTab === "real"
              ? "Browse registered sellers and makers on TrustBridge."
              : "Browse simulated demo sellers with mock verification and track records."}
          </p>
        </div>
        <div className="flex shrink-0 self-start rounded-full border border-field bg-surface p-1 lg:self-auto">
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
      </header>

      <div className="mt-10 lg:mt-16">
        {loadState === "loading" ? (
          <OpenRowsSkeleton label="Loading sellers…" rows={3} large />
        ) : null}

        {loadState === "error" ? (
          <ErrorPanel
            title="The sellers could not load"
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
                  href="/"
                  className={buttonStyles({ variant: "ghost", size: "lg" })}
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
          <CutCard className="min-h-[180px]! lg:min-h-[200px]!">
            <span className="block text-balance text-[26px] leading-[1.1] tracking-[-0.03em] text-ink-900 lg:text-[36px]">
              No {activeTab === "real" ? "real" : "demo"} sellers found
            </span>
            <span className="mt-3 block max-w-md text-base leading-6 text-ink-700">
              {activeTab === "real"
                ? "No real sellers have registered yet. Switch to Demo Sellers above to look around."
                : "No demo sellers found."}
            </span>
          </CutCard>
        ) : null}

        {loadState === "ready" && sellers.length > 0 ? (
          <ul className="divide-y divide-line border-y border-line">
            {sellers.map((seller) => (
              <SellerRow key={seller.businessId} seller={seller} />
            ))}
          </ul>
        ) : null}
      </div>
    </PageContainer>
  );
}

function SellerRow({ seller }: { seller: PublicSellerProfile }) {
  const { statistics, verification } = seller;
  const verified = verification.checks.filter(
    (check) => check.status === "demo_verified",
  ).length;

  return (
    <li>
      <article className="group relative -mx-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-6 rounded-[28px] px-3 py-8 transition-colors hover:bg-surface-card lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,4fr)_auto] lg:items-center lg:gap-x-10 lg:py-10">
        <div className="min-w-0">
          <h2 className="text-[32px] font-normal leading-none tracking-[-0.04em] text-ink-900 [overflow-wrap:anywhere] lg:text-[44px]">
            {seller.businessName}
          </h2>
          <p className="mt-3 text-base leading-6 text-ink-600">
            {seller.location} · {seller.category}
          </p>
          <p className="text-base leading-6 text-ink-600">
            {seller.realm === "demo"
              ? `${verified} of ${verification.checks.length} simulated checks verified`
              : "Registered seller"}
          </p>
        </div>

        <p className="col-span-2 flex items-center gap-4 lg:col-span-1">
          <span className="font-serif text-[56px] italic leading-none tracking-[-0.02em] text-ink-900 lg:text-[75px]">
            {statistics.completedCount}
          </span>{" "}
          <span className="max-w-[9rem] text-sm leading-5 text-ink-600">
            completed {statistics.completedCount === 1 ? "order" : "orders"} in
            the last 12 months
          </span>
        </p>

        <div className="col-span-2 min-w-0 space-y-3 lg:col-span-1">
          {statistics.smallSample ? null : (
            <OnTimeBar
              onTime={statistics.onTimeCount}
              late={statistics.lateCount}
            />
          )}
          <div className="text-base leading-6">
            {statistics.smallSampleMessage ? (
              <p className="font-medium text-ink-900">
                {statistics.smallSampleMessage}
              </p>
            ) : null}
            <p className="text-pretty text-ink-600">
              {statistics.summaries.onTime}
            </p>
          </div>
        </div>

        {/* Stretched so the whole row opens the profile. */}
        <Link
          href={`/sellers/${seller.businessId}`}
          aria-label={`View profile: ${seller.businessName}`}
          className="col-start-2 row-start-1 flex h-12 w-12 items-center justify-center rounded-full bg-mint text-ink-900 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-[28px] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-600 lg:col-start-4"
        >
          <UpRightArrow className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-[1.15] motion-reduce:transition-none" />
        </Link>
      </article>
    </li>
  );
}
