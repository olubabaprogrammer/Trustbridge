"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { getSellers } from "@/api/sellers";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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
    <PageContainer className="space-y-6 pt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="space-y-1">
          <p className="text-xs font-mono font-medium text-accent-orange uppercase tracking-wider">
            Public seller directory
          </p>
          <h1 className="text-3xl font-mono font-bold tracking-tight text-white uppercase">
            Sellers on TrustBridge
          </h1>
          <p className="max-w-3xl text-xs sm:text-sm font-mono leading-relaxed text-ink-600">
            {activeTab === "real"
              ? "Browse registered sellers and makers on TrustBridge."
              : "Browse simulated demo sellers with mock verification and track records."}
          </p>
        </div>

        {/* Tab Toggle: Real vs Demo */}
        <div className="inline-flex rounded-xl border border-white/10 bg-white/5 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              if (activeTab !== "real") {
                setLoadState("loading");
                setActiveTab("real");
              }
            }}
            className={`px-4 py-1.5 text-xs font-mono font-medium rounded-lg transition-all ${
              activeTab === "real"
                ? "bg-white text-black shadow-xs font-semibold"
                : "text-white/60 hover:text-white"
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
            className={`px-4 py-1.5 text-xs font-mono font-medium rounded-lg transition-all ${
              activeTab === "demo"
                ? "bg-white text-black shadow-xs font-semibold"
                : "text-white/60 hover:text-white"
            }`}
          >
            Demo Sellers
          </button>
        </div>
      </div>

      {loadState === "loading" ? (
        <Card tone="dark" className="p-6 text-xs font-mono text-ink-600" role="status">
          Loading sellers…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card tone="dark" className="p-6 space-y-4 border-danger-600/30">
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
            <Link href="/" className={buttonStyles({ variant: "ghost", size: "sm" })}>
              Back home
            </Link>
          </div>
        </Card>
      ) : null}

      {loadState === "ready" ? (
        sellers.length === 0 ? (
          <Card tone="dark" className="text-center py-12 space-y-2 border-dashed border-white/10">
            <span className="text-3xl text-white/30 block">00</span>
            <p className="text-sm font-mono font-semibold text-white">
              No {activeTab === "real" ? "real" : "demo"} sellers found
            </p>
            <p className="text-xs font-mono text-ink-600 max-w-md mx-auto">
              {activeTab === "real"
                ? "No real sellers have registered yet, or try switching to Demo Sellers above."
                : "No demo sellers found."}
            </p>
          </Card>
        ) : (
          <ul className="grid gap-2 sm:gap-3 md:grid-cols-2 xl:grid-cols-3">
            {sellers.map((seller) => {
              const verified = seller.verification.checks.filter(
                (check) => check.status === "demo_verified",
              ).length;

              return (
                <li key={seller.businessId}>
                  <Card
                    tone="inner"
                    className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6 bg-inner-card border border-black/5 hover:bg-white transition-all rounded-2xl"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-mono font-bold text-black">
                          {seller.businessName}
                        </h2>
                        {seller.realm === "real" ? (
                          <Badge variant="brand">Verified Seller</Badge>
                        ) : (
                          <Badge variant="warning">Simulated checks</Badge>
                        )}
                      </div>
                      <p className="text-xs font-mono text-black/70">
                        {seller.location} · {seller.category}
                      </p>
                      {seller.realm === "demo" && (
                        <p className="text-[11px] font-mono text-black/60">
                          {verified} of {seller.verification.checks.length} simulated checks verified.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 border-t border-black/10 pt-3 text-xs font-mono text-black/80">
                      <p>{seller.statistics.summaries.completedOrders}</p>
                      <p>{seller.statistics.summaries.onTime}</p>
                      {seller.statistics.smallSampleMessage ? (
                        <p className="font-medium text-warning-700">
                          {seller.statistics.smallSampleMessage}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-auto pt-2">
                      <Link
                        href={`/sellers/${seller.businessId}`}
                        className="group inline-flex items-center gap-2 rounded-xl bg-black text-white px-4 py-2 text-xs font-mono font-medium hover:bg-neutral-800 transition-all"
                      >
                        <span>View profile</span>
                        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </PageContainer>
  );
}
