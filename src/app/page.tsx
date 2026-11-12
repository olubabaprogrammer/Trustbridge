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
              milestone-based payments, evidence, delivery confirmation,
              independent dispute review and public seller track records. No
              real money moves through this demo.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/sellers"
              className={buttonStyles({ size: "md" })}
            >
              Browse sellers
            </Link>
            <Link
              href="/login"
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className={buttonStyles({ variant: "secondary", size: "md" })}
            >
              Sign up
            </Link>
            <Link
              href="/demo-login"
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              Try the demo
            </Link>
            <Link
              href="/orders"
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              Open demo orders
            </Link>
          </div>
        </div>

        <Card padding="lg" className="bg-brand-50">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            Demo snapshot
          </p>
          <dl className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-brand-100 pb-3">
              <dt className="text-sm text-ink-700">Sellers</dt>
              <dd className="text-sm font-semibold text-ink-900">
                3 public profiles
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-brand-100 pb-3">
              <dt className="text-sm text-ink-700">Orders</dt>
              <dd className="text-right text-sm font-semibold text-ink-900">
                6 live demo orders plus 6 completed historical orders
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-brand-100 pb-3">
              <dt className="text-sm text-ink-700">Accounts</dt>
              <dd className="text-right text-sm font-semibold text-ink-900">
                2 buyers · 3 sellers · 1 reviewer
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-sm text-ink-700">Payments and checks</dt>
              <dd>
                <Badge variant="warning">Simulated</Badge>
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-ink-900">
            Public seller profiles
          </h2>
          <p className="text-sm leading-6 text-ink-700">
            Read simulated verification checks, buyer-confirmed completion
            counts and small-sample messages without logging in.
          </p>
          <Link
            href="/sellers"
            className="inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            View the seller directory
          </Link>
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-ink-900">
            Milestone orders
          </h2>
          <p className="text-sm leading-6 text-ink-700">
            Follow an order from agreement through simulated funding, evidence,
            approval and delivery confirmation.
          </p>
          <Link
            href="/orders"
            className="inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            Open the orders workspace
          </Link>
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-ink-900">
            Private track records
          </h2>
          <p className="text-sm leading-6 text-ink-700">
            Sellers and reviewers can inspect every event, the order it belongs
            to, and why it did or did not count publicly.
          </p>
          <Link
            href="/demo-login"
            className="inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            Choose a demo account
          </Link>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight text-ink-900 sm:text-2xl">
            How TrustBridge works
          </h2>
          <p className="max-w-3xl text-sm text-ink-700 sm:text-base">
            The demo follows a milestone-based order flow. Payments, escrow and
            verification checks are simulated portfolio data, not real
            financial or identity services.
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
