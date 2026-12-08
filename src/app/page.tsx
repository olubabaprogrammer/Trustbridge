import Link from "next/link";

export default function HomePage() {
  return (
    <div>
      <section>
        <p>VERIFIED COMMERCE FOR SMALL FASHION BUSINESSES</p>

        <h1>PROTECTED PAYMENTS &amp; MILESTONE COMMERCE</h1>

        <p>
          A portfolio project exploring seller verification, milestone-based
          payments, evidence, delivery confirmation, independent dispute
          review, and public seller track records. No real money moves through
          this demo.
        </p>

        <p>
          <Link href="/demo-login">Try the demo</Link>
        </p>
      </section>

      <section>
        <p>01 · VERIFICATION &amp; PROOF</p>

        <p>
          Public seller profiles provide simulated verification checks,
          buyer-confirmed completion counts, and small-sample metrics without
          logging in.
        </p>

        <p>
          <Link href="/sellers">View seller directory</Link>
        </p>

        <h2>
          Shared records of work agreed, staged simulated funding, delivery
          confirmations, and neutral reviewer resolutions.
        </h2>

        <p>
          Follow an order from agreement through simulated funding, evidence,
          approval and completion.
        </p>

        <p>
          All financial transactions, escrow holds, and verification badges are
          simulated portfolio data.
        </p>
      </section>

      <section>
        <article>
          <p>01</p>
          <h3>Agree the work</h3>
          <p>
            The seller creates an order agreement with clear milestones,
            amounts and due dates. The buyer reviews and accepts it.
          </p>
          <p>
            <Link href="/orders">Open the orders workspace</Link>
          </p>
          <p>
            <span>Milestone breakdown</span> <span>Structured flow</span>
          </p>
        </article>

        <article>
          <p>02</p>
          <h3>Fund and build</h3>
          <p>
            Funding is simulated. The seller submits evidence for each
            milestone and the buyer approves the work step by step before
            funds release.
          </p>
          <p>Simulated payments and escrow tracking</p>
          <p>Fictional demo data</p>
          <p>Step 02 of 03</p>
          <p>
            <Link href="/demo-login">Try demo step 2</Link>
          </p>
        </article>

        <article>
          <p>Demo snapshot</p>
          <p>Fictional demo data</p>
          <p>2 buyers · 3 sellers · 1 reviewer</p>
          <p>6 live demo orders · 6 historical orders</p>

          <p>03</p>
          <h3>Confirm or dispute</h3>
          <p>
            The buyer confirms delivery to complete the order, or opens a
            dispute for an independent reviewer to decide.
          </p>
          <p>
            <Link href="/sellers">Browse seller profiles</Link>
          </p>
        </article>
      </section>
    </div>
  );
}
