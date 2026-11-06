"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

const steps = [
  {
    number: "01",
    title: "Agree the work",
    description:
      "The seller creates an order agreement with clear milestones, amounts and due dates. The buyer reviews and accepts it.",
  },
  {
    number: "02",
    title: "Fund and build",
    description:
      "Funding is simulated. The seller submits evidence for each milestone and the buyer approves the work step by step.",
  },
  {
    number: "03",
    title: "Confirm or dispute",
    description:
      "The buyer confirms delivery to complete the order, or opens a dispute for an independent reviewer to decide.",
  },
];

export default function HomePage() {
  return (
    <PageContainer className="space-y-10">
      <section className="grid gap-8 rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-10 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div className="space-y-6">
          <Badge variant="warning">
            Simulated payment — no real money
          </Badge>
          <div className="space-y-4">
            <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl lg:text-5xl">
              Verified commerce for small fashion businesses
            </h1>
            <p className="max-w-2xl text-base leading-7 text-ink-700 sm:text-lg">
              TrustBridge is a portfolio project exploring seller verification,
              milestone-based payments, evidence, delivery confirmation and
              independent dispute review. No real money moves through this
              demo.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/orders"
              className={buttonStyles({ size: "md" })}
            >
              Browse demo orders
            </Link>
            <Link
              href="#how-it-works"
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              How it works
            </Link>
          </div>
        </div>

        <Card padding="lg" className="bg-brand-50">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            Demo snapshot
          </p>
          <dl className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-brand-100 pb-3">
              <dt className="text-sm text-ink-700">Orders</dt>
              <dd className="text-sm font-semibold text-ink-900">
                5 mock orders
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-brand-100 pb-3">
              <dt className="text-sm text-ink-700">Accounts</dt>
              <dd className="text-right text-sm font-semibold text-ink-900">
                2 buyers · 2 sellers · 1 reviewer
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-sm text-ink-700">Payments</dt>
              <dd>
                <Badge variant="warning">Simulated</Badge>
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <section id="how-it-works" className="scroll-mt-8 space-y-4">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight text-ink-900 sm:text-2xl">
            How TrustBridge works
          </h2>
          <p className="max-w-3xl text-sm text-ink-700 sm:text-base">
            The demo follows a milestone-based flow. This first block sets up
            the foundation; each workflow is added in the next blocks.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <Card key={step.number} className="space-y-2">
              <span className="font-mono text-xs font-semibold text-brand-600">
                {step.number}
              </span>
              <h3 className="text-base font-semibold text-ink-900">
                {step.title}
              </h3>
              <p className="text-sm leading-6 text-ink-700">
                {step.description}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
