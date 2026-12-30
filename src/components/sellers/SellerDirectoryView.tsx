"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
import { getSellers } from "@/api/sellers";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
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

  return (
    <PageContainer className="py-10 sm:py-14 space-y-8">
      <header className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-700">
            01 · Public seller directory
          </p>
          <h1 className="text-4xl font-normal leading-[1.02] tracking-[-0.04em] text-ink-900 sm:text-5xl">
            Sellers on{" "}
            <span className="font-serif italic tracking-[-0.02em] text-brand-700">
              TrustBridge
            </span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed tracking-[-0.015em] text-ink-600">
            {activeTab === "real"
              ? "Browse registered sellers and makers on TrustBridge."
              : "Browse simulated demo sellers with mock verification and track records."}
          </p>
        </div>

        {/* Tab Toggle: Real vs Demo */}
        <div className="inline-flex self-start rounded-full border border-line bg-surface-50 p-1 sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              if (activeTab !== "real") {
                setLoadState("loading");
                setActiveTab("real");
              }
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
              activeTab === "real"
                ? "bg-ink-900 text-white shadow-xs"
                : "text-ink-600 hover:text-ink-900"
            }`}
          >
            Real Sellers
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeTab !== "demo") {
                setLoadState("loading");
                setActiveTab("demo");
              }
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
              activeTab === "demo"
                ? "bg-ink-900 text-white shadow-xs"
                : "text-ink-600 hover:text-ink-900"
            }`}
          >
            Demo Sellers
          </button>
        </div>
      </header>

      {loadState === "loading" ? (
        <div
          className="rounded-[28px] border border-line bg-surface-card p-6 text-sm text-ink-600"
          role="status"
        >
          Loading sellers…
        </div>
      ) : null}

      {loadState === "error" ? (
        <div className="space-y-4 rounded-[28px] border border-danger-600/30 bg-danger-50/40 p-6">
          <p className="text-sm text-danger-700">{errorMessage}</p>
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
              href="/"
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              Back home
            </Link>
          </div>
        </div>
      ) : null}

      {loadState === "ready" ? (
        sellers.length === 0 ? (
          <div className="space-y-2 rounded-[28px] border border-dashed border-line bg-surface-card py-14 text-center">
            <span className="block font-serif text-4xl italic text-ink-500">
              00
            </span>
            <p className="text-sm font-medium text-ink-900">
              No {activeTab === "real" ? "real" : "demo"} sellers found
            </p>
            <p className="mx-auto max-w-md text-xs text-ink-600">
              {activeTab === "real"
                ? "No real sellers have registered yet, or try switching to Demo Sellers above."
                : "No demo sellers found."}
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sellers.map((seller, index) => {
              const verified = seller.verification.checks.filter(
                (check) => check.status === "demo_verified",
              ).length;

              return (
                <li key={seller.businessId} className="flex">
                  <article className="flex w-full flex-col justify-between gap-6 rounded-[28px] border border-line bg-surface p-6 transition-colors hover:border-ink-500/40 hover:bg-surface-card">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <span className="font-serif text-2xl italic leading-none text-ink-500">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        {seller.realm === "real" ? (
                          <Badge variant="neutral">Registered seller</Badge>
                        ) : (
                          <Badge variant="warning">Simulated checks</Badge>
                        )}
                      </div>

                      <div className="space-y-1">
                        <h2 className="text-xl font-medium tracking-[-0.03em] text-ink-900">
                          {seller.businessName}
                        </h2>
                        <p className="text-xs text-ink-600">
                          {seller.location} · {seller.category}
                        </p>
                        {seller.realm === "demo" ? (
                          <p className="text-xs text-ink-500">
                            {verified} of {seller.verification.checks.length}{" "}
                            simulated checks verified.
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-line pt-4 text-xs leading-relaxed text-ink-700">
                      <p>{seller.statistics.summaries.completedOrders}</p>
                      <p>{seller.statistics.summaries.onTime}</p>
                      {seller.statistics.smallSampleMessage ? (
                        <p className="font-medium text-warning-700">
                          {seller.statistics.smallSampleMessage}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <Link
                        href={`/sellers/${seller.businessId}`}
                        className="group inline-flex w-full items-center justify-between gap-2 rounded-full bg-ink-900 px-4 py-2.5 text-xs font-medium text-white transition-all hover:bg-ink-700 active:scale-[0.98]"
                      >
                        <span>View profile</span>
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15">
                          <UpRightArrow className="h-2.5 w-2.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </PageContainer>
  );
}
