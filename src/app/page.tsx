import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ChevronRight } from "lucide-react";
import { Reveal } from "@/components/landing/Reveal";
import { CountUp } from "@/components/landing/CountUp";
import { Drift } from "@/components/landing/Drift";
import { Parallax } from "@/components/landing/Parallax";
import { BridgeIllustration } from "@/components/landing/BridgeIllustration";
import { buttonStyles } from "@/components/ui/Button";

function rv(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

const snapshot = [
  { value: 2, label: "buyers" },
  { value: 3, label: "sellers" },
  { value: 1, label: "reviewer" },
  { value: 6, label: "live demo orders" },
  { value: 6, label: "historical orders" },
];

export default function HomePage() {
  return (
    <>
      <Reveal />

      {/* 1. HERO */}
      <section
        id="hero"
        className="relative overflow-hidden px-4 pb-16 pt-10 sm:px-6 lg:px-10"
      >
        <div className="relative mx-auto flex min-h-[78vh] max-w-7xl flex-col justify-between gap-12">
          <p
            className="hero-fade t-label text-mid"
            style={{ animationDelay: "280ms" }}
          >
            VERIFIED COMMERCE FOR SMALL FASHION BUSINESSES
          </p>

          <div className="relative flex items-center justify-center py-[3vw]">
            <div className="hero-fade w-full" style={{ animationDelay: "0ms" }}>
              <Parallax speed={0.1} className="w-full">
                <span
                  aria-hidden="true"
                  className="wordmark block whitespace-nowrap text-center text-[12vw] text-ink"
                >
                  TRUSTBRIDGE
                </span>
              </Parallax>
            </div>

            <div
              className="hero-fade pointer-events-none absolute inset-0"
              style={{ animationDelay: "140ms" }}
            >
              <Parallax speed={0.24} className="h-full w-full">
                <BridgeIllustration className="h-full w-full text-ink" />
              </Parallax>
            </div>
          </div>

          <div className="rv mx-auto max-w-3xl text-center" style={rv(0)}>
            <h1
              className="h-section"
              style={{ fontSize: "clamp(20px, 2.2vw, 34px)" }}
            >
              PROTECTED PAYMENTS &amp; MILESTONE COMMERCE
            </h1>
            <p className="t-body mx-auto mt-4 max-w-2xl text-mid">
              A portfolio project exploring seller verification, milestone-based
              payments, evidence, delivery confirmation, independent dispute
              review, and public seller track records. No real money moves
              through this demo.
            </p>
            <div className="mt-6">
              <Link
                href="/demo-login"
                className={buttonStyles({ variant: "primary", size: "lg" })}
              >
                Try the demo
              </Link>
            </div>
          </div>

          <p
            className="hero-fade t-label ml-auto text-mid"
            style={{ animationDelay: "280ms" }}
          >
            Simulated payment, no real money.
          </p>
        </div>
      </section>

      {/* 2. PROOF */}
      <section id="proof" className="relative py-20 sm:py-24">
        <div className="grid items-stretch gap-10 lg:grid-cols-2 lg:gap-16">
          <div
            className="rv px-4 sm:px-6 lg:pl-[max(2.5rem,calc((100vw_-_80rem)/2_+_2.5rem))] lg:pr-10"
            style={rv(0)}
          >
            <span className="t-label inline-flex bg-signal px-2.5 py-1 text-ink">
              01 · VERIFICATION &amp; PROOF
            </span>

            <p className="t-body mt-6 max-w-xl text-mid">
              Public seller profiles provide simulated verification checks,
              buyer-confirmed completion counts, and small-sample metrics
              without logging in.
            </p>

            <div className="mt-6">
              <Link
                href="/sellers"
                className={buttonStyles({ variant: "outline", size: "md" })}
              >
                View seller directory
              </Link>
            </div>

            <h2 className="h-section mt-10 max-w-2xl">
              Shared records of work agreed, staged simulated funding, delivery
              confirmations, and neutral reviewer resolutions.
            </h2>

            <p className="t-body mt-6 max-w-xl text-mid">
              Follow an order from agreement through simulated funding,
              evidence, approval and completion.
            </p>
            <p className="t-body mt-4 max-w-xl text-mid">
              All financial transactions, escrow holds, and verification badges
              are simulated portfolio data.
            </p>
          </div>

          <div
            className="rv relative min-h-[360px] overflow-hidden lg:min-h-full"
            style={rv(1)}
          >
            <Drift className="absolute inset-0">
              <Image
                src="/media/light-poster.svg"
                alt=""
                fill
                unoptimized
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="photo object-cover"
              />
            </Drift>
          </div>
        </div>
      </section>

      {/* 3. STEPS */}
      <section id="steps" className="px-4 py-20 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 md:grid-cols-3">
          <article
            className="rv group relative overflow-hidden border border-line bg-lichen p-6"
            style={rv(0)}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.09]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(15,20,18,0.06) 0, rgba(15,20,18,0.06) 1px, transparent 1px, transparent 32px)",
              }}
            />
            <div className="relative z-10 flex h-full flex-col">
              <span
                className="wordmark text-6xl text-ink"
                style={{ fontWeight: 800 }}
              >
                01
              </span>
              <h3
                className="t-body mt-4 text-ink"
                style={{ fontSize: "1.25rem", fontWeight: 600 }}
              >
                Agree the work
              </h3>
              <p className="t-body mt-3 text-mid">
                The seller creates an order agreement with clear milestones,
                amounts and due dates. The buyer reviews and accepts it.
              </p>

              <Link
                href="/orders"
                className="t-nav mt-6 inline-flex items-center gap-2 font-semibold text-ink"
              >
                Open the orders workspace
                <ChevronRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1.5" />
              </Link>

              <div className="mt-6 border-t border-line pt-4">
                <p className="t-label text-mid">Milestone breakdown</p>
                <p className="t-label mt-1 text-ink">Structured flow</p>
              </div>
            </div>
          </article>

          <article
            className="rv group relative overflow-hidden border border-line bg-lichen p-6"
            style={rv(1)}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.09]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(15,20,18,0.06) 0, rgba(15,20,18,0.06) 1px, transparent 1px, transparent 32px)",
              }}
            />
            <div className="relative z-10 flex h-full flex-col">
              <span
                className="wordmark text-6xl text-ink"
                style={{ fontWeight: 800 }}
              >
                02
              </span>
              <h3
                className="t-body mt-4 text-ink"
                style={{ fontSize: "1.25rem", fontWeight: 600 }}
              >
                Fund and build
              </h3>
              <p className="t-body mt-3 text-mid">
                Funding is simulated. The seller submits evidence for each
                milestone and the buyer approves the work step by step before
                funds release.
              </p>
              <p className="t-body mt-3 text-mid">
                Simulated payments and escrow tracking
              </p>
              <p className="t-label mt-2 text-mid">Fictional demo data</p>
              <p className="t-label mt-1 text-mid">Step 02 of 03</p>

              <Link
                href="/demo-login"
                className="t-nav mt-6 inline-flex items-center gap-2 font-semibold text-ink"
              >
                Try demo step 2
                <ChevronRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1.5" />
              </Link>
            </div>
          </article>

          <article
            className="rv group relative overflow-hidden border border-line bg-lichen p-6"
            style={rv(2)}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.09]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(15,20,18,0.06) 0, rgba(15,20,18,0.06) 1px, transparent 1px, transparent 32px)",
              }}
            />
            <div className="relative z-10 flex h-full flex-col">
              <span
                className="wordmark text-6xl text-ink"
                style={{ fontWeight: 800 }}
              >
                03
              </span>
              <h3
                className="t-body mt-4 text-ink"
                style={{ fontSize: "1.25rem", fontWeight: 600 }}
              >
                Confirm or dispute
              </h3>
              <p className="t-body mt-3 text-mid">
                The buyer confirms delivery to complete the order, or opens a
                dispute for an independent reviewer to decide.
              </p>

              <Link
                href="/sellers"
                className="t-nav mt-6 inline-flex items-center gap-2 font-semibold text-ink"
              >
                Browse seller profiles
                <ChevronRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1.5" />
              </Link>
            </div>
          </article>
        </div>
      </section>

      {/* 4. SNAPSHOT */}
      <section id="snapshot" className="px-4 py-20 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div
            className="rv flex flex-wrap items-center justify-between gap-4"
            style={rv(0)}
          >
            <h2 className="t-label text-mid">Demo snapshot</h2>
            <span className="t-label inline-flex bg-signal px-2.5 py-1 text-ink">
              Fictional demo data
            </span>
          </div>

          <p className="sr-only">2 buyers · 3 sellers · 1 reviewer</p>
          <p className="sr-only">
            6 live demo orders · 6 historical orders
          </p>

          <dl className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
            {snapshot.map((stat, index) => (
              <div
                key={stat.label}
                className="rv flex flex-col border-t border-line py-6 first:border-t-0 sm:pl-0 lg:border-l lg:border-t-0 lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
                style={rv(index + 1)}
              >
                <dt className="t-label order-2 mt-3 text-mid">
                  {stat.label}
                </dt>
                <dd
                  className="wordmark order-1 text-5xl text-ink sm:text-6xl"
                  style={{ fontWeight: 800 }}
                >
                  <CountUp value={stat.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 5. CTA */}
      <section id="cta" className="px-4 py-24 sm:px-6 lg:px-10">
        <div
          className="rv mx-auto flex max-w-3xl flex-col items-center gap-8 text-center"
          style={rv(0)}
        >
          <p className="t-label text-mid">
            Verified commerce and protected payments for bespoke fashion.
          </p>
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <Link
              href="/demo-login"
              className={buttonStyles({ variant: "primary", size: "lg" })}
            >
              Try the demo
            </Link>
            <Link
              href="/sellers"
              className="t-nav font-semibold text-ink underline decoration-1 underline-offset-4"
            >
              Browse seller profiles
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
