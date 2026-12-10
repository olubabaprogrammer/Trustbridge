import Link from "next/link";
import type { CSSProperties } from "react";
import { Scene } from "@/components/landing/Scene";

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
      <Scene style={{ "--sun": 1 } as CSSProperties} />

      <div style={{ position: "relative", zIndex: 1, color: "white" }}>
        <section id="hero">
          <p>VERIFIED COMMERCE FOR SMALL FASHION BUSINESSES</p>

          <span aria-hidden="true">TRUSTBRIDGE</span>

          <div>
            <h1>PROTECTED PAYMENTS &amp; MILESTONE COMMERCE</h1>
            <p>
              A portfolio project exploring seller verification, milestone-based
              payments, evidence, delivery confirmation, independent dispute
              review, and public seller track records. No real money moves
              through this demo.
            </p>
            <Link href="/demo-login">Try the demo</Link>
          </div>

          <p>Simulated payment, no real money.</p>
        </section>

        <section id="proof">
          <div>
            <span>01 · VERIFICATION &amp; PROOF</span>

            <p>
              Public seller profiles provide simulated verification checks,
              buyer-confirmed completion counts, and small-sample metrics
              without logging in.
            </p>

            <Link href="/sellers">View seller directory</Link>

            <h2>
              Shared records of work agreed, staged simulated funding, delivery
              confirmations, and neutral reviewer resolutions.
            </h2>

            <p>
              Follow an order from agreement through simulated funding,
              evidence, approval and completion.
            </p>
            <p>
              All financial transactions, escrow holds, and verification badges
              are simulated portfolio data.
            </p>
          </div>
        </section>

        <section id="steps">
          <article>
            <span>01</span>
            <h3>Agree the work</h3>
            <p>
              The seller creates an order agreement with clear milestones,
              amounts and due dates. The buyer reviews and accepts it.
            </p>

            <Link href="/orders">Open the orders workspace</Link>

            <div>
              <p>Milestone breakdown</p>
              <p>Structured flow</p>
            </div>
          </article>

          <article>
            <span>02</span>
            <h3>Fund and build</h3>
            <p>
              Funding is simulated. The seller submits evidence for each
              milestone and the buyer approves the work step by step before
              funds release.
            </p>
            <p>Simulated payments and escrow tracking</p>
            <p>Fictional demo data</p>
            <p>Step 02 of 03</p>

            <Link href="/demo-login">Try demo step 2</Link>
          </article>

          <article>
            <span>03</span>
            <h3>Confirm or dispute</h3>
            <p>
              The buyer confirms delivery to complete the order, or opens a
              dispute for an independent reviewer to decide.
            </p>

            <Link href="/sellers">Browse seller profiles</Link>
          </article>
        </section>

        <section id="snapshot">
          <div>
            <h2>Demo snapshot</h2>
            <span>Fictional demo data</span>
          </div>

          <p>
            <span>2 buyers · 3 sellers · 1 reviewer</span>
          </p>
          <p>
            <span>6 live demo orders · 6 historical orders</span>
          </p>

          <dl>
            {snapshot.map((stat) => (
              <div key={stat.label}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="cta">
          <div>
            <p>Verified commerce and protected payments for bespoke fashion.</p>
            <div>
              <Link href="/demo-login">Try the demo</Link>
              <Link href="/sellers">Browse seller profiles</Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
