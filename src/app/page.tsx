"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useReveal } from "@/lib/useReveal";
import { cn } from "@/lib/cn";

export default function HomePage() {
  const storyReveal = useReveal(0.1);
  const bentoReveal = useReveal(0.1);

  return (
    <div className="relative w-full">
      {/* ---------------------------------------------------- */}
      {/* 1. HERO SECTION                                      */}
      {/* ---------------------------------------------------- */}
      <section className="relative w-full min-h-[calc(100vh-5rem)] flex flex-col justify-between px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto">
        {/* Top-center hero typography */}
        <div className="pt-28 sm:pt-40 flex flex-col items-center text-center max-w-4xl mx-auto">
          {/* Eyebrow */}
          <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.3em] text-white/70 animate-fade-up [animation-delay:300ms]">
            VERIFIED COMMERCE FOR SMALL FASHION BUSINESSES
          </p>

          {/* H1 in retro dot-matrix display face */}
          <h1 className="mt-4 font-bubbledot text-3xl sm:text-5xl md:text-6xl lg:text-7xl text-white tracking-tight leading-[0.95] uppercase animate-fade-up [animation-delay:500ms]">
            PROTECTED PAYMENTS & MILESTONE COMMERCE
          </h1>
        </div>

        {/* Bottom row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 pb-8 sm:pb-14 pt-16">
          <p className="text-xs sm:text-sm font-mono text-white/60 max-w-sm leading-relaxed animate-fade-up [animation-delay:700ms]">
            A portfolio project exploring seller verification, milestone-based
            payments, evidence, delivery confirmation, independent dispute
            review, and public seller track records. No real money moves through
            this demo.
          </p>

          <div className="animate-fade-up [animation-delay:900ms]">
            <Link
              href="/demo-login"
              className="group inline-flex items-center gap-3 rounded-2xl bg-black border border-white/20 px-5 py-3 text-sm font-mono font-medium text-white shadow-xl hover:border-white/40 active:scale-[0.98] transition-all"
            >
              <span>Try the demo</span>
              <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-accent-orange text-white transition-transform group-hover:translate-x-0.5">
                <ChevronRight className="w-5 h-5" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- */}
      {/* 2. STORY SECTION (Full bleed pale background)         */}
      {/* ---------------------------------------------------- */}
      <section
        ref={storyReveal.ref}
        className="w-full relative min-h-screen overflow-hidden bg-pale text-black flex flex-col justify-between px-4 sm:px-6 lg:px-10 pt-28 pb-12 sm:pb-16"
        style={{
          backgroundImage: "url(/media/light-poster.svg)",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          backgroundSize: "cover",
        }}
      >
        {/* Top-left: Mono statement & white button */}
        <div
          className={cn(
            "flex flex-col sm:flex-row sm:items-center justify-between gap-6 transition-all duration-700",
            storyReveal.revealed
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-6",
          )}
        >
          <div className="space-y-1.5 max-w-md">
            <span className="font-bubbledot text-xs text-black/50 uppercase tracking-wider">
              01 · VERIFICATION & PROOF
            </span>
            <p className="text-sm font-mono text-black/80 font-medium">
              Public seller profiles provide simulated verification checks,
              buyer-confirmed completion counts, and small-sample metrics
              without logging in.
            </p>
          </div>

          <Link
            href="/sellers"
            className="group inline-flex items-center gap-3 rounded-2xl bg-white text-black px-5 py-3 text-sm font-mono font-medium shadow-md hover:bg-neutral-50 active:scale-[0.98] transition-all self-start sm:self-auto border border-black/5"
          >
            <span>View seller directory</span>
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-black text-white transition-transform group-hover:translate-x-0.5">
              <ChevronRight className="w-4 h-4" />
            </span>
          </Link>
        </div>

        {/* Bottom row statements */}
        <div
          className={cn(
            "grid grid-cols-1 md:grid-cols-2 gap-8 pt-20 transition-all duration-700 delay-150",
            storyReveal.revealed
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8",
          )}
        >
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-mono font-medium leading-tight">
              Shared records of work agreed, staged simulated funding,{" "}
              <span className="text-black/40">
                delivery confirmations, and neutral reviewer resolutions.
              </span>
            </h2>
          </div>

          <div className="flex flex-col justify-end md:text-right space-y-2">
            <p className="text-xl sm:text-2xl font-mono">
              <span className="text-black/50">Follow an order from agreement</span>{" "}
              <strong className="font-semibold text-black">
                through simulated funding, evidence, approval and completion.
              </strong>
            </p>
            <p className="text-xs font-mono text-black/40 pt-2">
              All financial transactions, escrow holds, and verification badges are
              simulated portfolio data.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- */}
      {/* 3. BENTO GRID SECTION (bg-[#E8E5E9], gap-2 sm:gap-3) */}
      {/* ---------------------------------------------------- */}
      <section
        ref={bentoReveal.ref}
        className="w-full min-h-screen bg-secondary-light p-2 sm:p-3 overflow-hidden text-black"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-3 h-full">
          {/* Column 1: Texture image card, numeral, description, pale bar, stat row */}
          <div
            className={cn(
              "rounded-2xl overflow-hidden min-h-[500px] p-6 flex flex-col justify-between border border-black/5 transition-all duration-700",
              bentoReveal.revealed ? "opacity-100 scale-100" : "opacity-0 scale-95",
            )}
            style={{
              backgroundImage: "url(/media/texture-card.svg)",
              backgroundSize: "cover",
            }}
          >
            <div>
              <span className="font-bubbledot text-5xl sm:text-6xl text-black/80 block">
                01
              </span>
              <h3 className="mt-4 text-xl font-mono font-semibold text-black">
                Agree the work
              </h3>
              <p className="mt-2 text-xs font-mono text-black/70 leading-relaxed max-w-xs">
                The seller creates an order agreement with clear milestones,
                amounts and due dates. The buyer reviews and accepts it.
              </p>
            </div>

            <div className="space-y-2 pt-8">
              {/* Pale bar card */}
              <Link
                href="/orders"
                className="group flex items-center justify-between p-3.5 rounded-xl bg-pale border border-black/10 hover:border-black/30 transition-colors"
              >
                <span className="text-xs font-mono font-medium text-black">
                  Open the orders workspace
                </span>
                <span className="w-7 h-7 rounded-lg bg-black text-white flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </Link>

              {/* Stat row */}
              <div className="flex items-center justify-between px-2 pt-1 text-[11px] font-mono text-black/60">
                <span>Milestone breakdown</span>
                <span className="font-semibold text-black">Structured flow</span>
              </div>
            </div>
          </div>

          {/* Column 2: Dark card, copy in white/70, large display marker, orange arrow */}
          <div
            className={cn(
              "rounded-2xl overflow-hidden min-h-[500px] p-6 sm:p-8 bg-black text-white flex flex-col justify-between relative border border-white/10 transition-all duration-700 delay-150",
              bentoReveal.revealed ? "opacity-100 scale-100" : "opacity-0 scale-95",
            )}
          >
            <div className="space-y-4">
              <span className="font-bubbledot text-5xl sm:text-6xl text-accent-orange block">
                02
              </span>
              <h3 className="text-xl sm:text-2xl font-mono font-semibold text-white">
                Fund and build
              </h3>
              <p className="text-xs sm:text-sm font-mono text-white/70 leading-relaxed max-w-sm">
                Funding is simulated. The seller submits evidence for each
                milestone and the buyer approves the work step by step before
                funds release.
              </p>
            </div>

            <div className="space-y-4 pt-10">
              <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white/60">
                <p>Simulated payments and escrow tracking</p>
                <p className="text-[10px] text-white/40 mt-0.5">
                  Fictional demo data
                </p>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-white/50">
                  Step 02 of 03
                </span>
                <Link
                  href="/demo-login"
                  className="flex items-center justify-center w-12 h-12 rounded-xl bg-accent-orange text-white hover:bg-orange-600 active:scale-95 transition-all shadow-lg"
                  aria-label="Try demo step 2"
                >
                  <ChevronRight className="w-6 h-6" />
                </Link>
              </div>
            </div>
          </div>

          {/* Column 3: White container holding tiles & pale #EBE8EB card */}
          <div
            className={cn(
              "rounded-2xl p-2 sm:p-3 bg-white flex flex-col justify-between gap-2 sm:gap-3 min-h-[500px] border border-black/5 transition-all duration-700 delay-300",
              bentoReveal.revealed ? "opacity-100 scale-100" : "opacity-0 scale-95",
            )}
          >
            {/* Top pale card */}
            <div className="p-5 rounded-xl bg-pale border border-black/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-semibold uppercase text-black/50">
                  Demo snapshot
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-warning-50 border border-warning-600/30 text-warning-700 font-medium">
                  Fictional demo data
                </span>
              </div>
              <p className="text-xs font-mono text-black/70">
                2 buyers · 3 sellers · 1 reviewer
              </p>
              <p className="text-xs font-mono text-black/70">
                6 live demo orders · 6 historical orders
              </p>
            </div>

            {/* Bottom pale inner card (#EBE8EB) */}
            <div className="p-5 rounded-xl bg-inner-card border border-black/5 flex-1 flex flex-col justify-between">
              <div>
                <span className="font-bubbledot text-4xl sm:text-5xl text-black/70 block">
                  03
                </span>
                <h3 className="mt-3 text-lg font-mono font-semibold text-black">
                  Confirm or dispute
                </h3>
                <p className="mt-2 text-xs font-mono text-black/70 leading-relaxed">
                  The buyer confirms delivery to complete the order, or opens a
                  dispute for an independent reviewer to decide.
                </p>
              </div>

              <div className="pt-4 mt-auto">
                <Link
                  href="/sellers"
                  className="group flex items-center justify-between p-3 rounded-lg bg-white border border-black/10 hover:border-black/30 transition-colors"
                >
                  <span className="text-xs font-mono font-medium text-black">
                    Browse seller profiles
                  </span>
                  <span className="w-6 h-6 rounded-md bg-black text-white flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                    <ChevronRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
