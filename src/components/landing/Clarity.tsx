import Link from "next/link";
import { Chars } from "@/components/landing/Chars";
import { UpRightArrow } from "@/components/landing/Icons";
import { StatCard } from "@/components/landing/StatCard";
import styles from "./Clarity.module.css";

const CARDS = [
  {
    number: "01",
    title: "Agree the work",
    text: "The seller creates an order agreement with clear milestones, amounts and due dates. The buyer reviews and accepts it.",
    labels: ["Milestone breakdown", "Structured flow"],
    link: { href: "/orders", label: "Open the orders workspace" },
    blue: false,
  },
  {
    number: "02",
    title: "Fund and build",
    text: "Funding is simulated. The seller submits evidence for each milestone and the buyer approves the work step by step before funds release.",
    labels: ["Simulated payments and escrow tracking", "Fictional demo data"],
    link: { href: "/demo-login", label: "Try demo step 2" },
    blue: false,
  },
  {
    number: "03",
    title: "Confirm or dispute",
    text: "The buyer confirms delivery to complete the order, or opens a dispute for an independent reviewer to decide.",
    labels: [],
    link: { href: "/sellers", label: "Browse seller profiles" },
    blue: true,
  },
];

export function Clarity() {
  return (
    <section id="clarity" className={styles.clarity}>
      <h2
        className={styles.headline}
        aria-label="Verification & Proof"
        data-reveal="clarity-headline"
      >
        <span className={styles.line} data-line aria-hidden="true">
          <Chars text="Verification" />
        </span>
        <span className={styles.line} data-line aria-hidden="true">
          <span className={styles.serif}>
            <Chars text="& Proof" />
          </span>
        </span>
      </h2>

      <div className={styles.right} data-reveal="clarity-text">
        <p className={styles.label}>01 · VERIFICATION &amp; PROOF</p>
        <p className={styles.body}>
          Public seller profiles provide simulated verification checks,
          buyer-confirmed completion counts, and small-sample metrics without
          logging in.
        </p>
        <Link href="/sellers" className={styles.cta}>
          <span className={styles.ctaLabel}>View seller directory</span>
          <span className={styles.ctaArrow}>
            <UpRightArrow className={styles.ctaIcon} />
          </span>
        </Link>
      </div>

      <div className={styles.cardsRow}>
        {CARDS.map((card) => (
          <div
            key={card.number}
            className={styles.cardWrap}
            data-reveal="clarity-card"
          >
            <StatCard
              number={card.number}
              title={card.title}
              text={card.text}
              labels={card.labels}
              link={card.link}
              blue={card.blue}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
