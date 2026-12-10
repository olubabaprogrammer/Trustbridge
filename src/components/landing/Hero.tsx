import Link from "next/link";
import { Chars } from "@/components/landing/Chars";
import { UpRightArrow } from "@/components/landing/Icons";
import { LensCard } from "@/components/landing/LensCard";
import styles from "./Hero.module.css";

export function Hero() {
  return (
    <section id="top" className={styles.hero}>
      <h1
        className={styles.headline}
        aria-label="Protected Payments & Milestone Commerce"
        data-reveal="headline"
      >
        <span className={styles.line} data-line aria-hidden="true">
          <Chars text="Protected " />
          <span className={styles.serif}>
            <Chars text="Payments" />
          </span>
        </span>
        <span
          className={`${styles.line} ${styles.lineTwo}`}
          data-line
          aria-hidden="true"
        >
          <Chars text="& Milestone Commerce" />
        </span>
      </h1>

      <div className={styles.right}>
        <p className={styles.eyebrow} data-reveal="eyebrow">
          VERIFIED COMMERCE FOR SMALL FASHION BUSINESSES
        </p>

        <div className={styles.lead} data-reveal="lead">
          <p className={styles.body}>
            A portfolio project exploring seller verification, milestone-based
            payments, evidence, delivery confirmation, independent dispute
            review, and public seller track records.
          </p>
          <p className={styles.body}>No real money moves through this demo.</p>
        </div>

        <div className={styles.demoRow}>
          <Link
            href="/demo-login"
            className={styles.demoButton}
            data-reveal="demo"
          >
            <span className={styles.demoLabel}>Try the demo</span>
            <span className={styles.demoArrow}>
              <UpRightArrow className={styles.demoIcon} />
            </span>
          </Link>
        </div>
      </div>

      <LensCard />

      <Link href="#clarity" className={styles.discover} data-reveal="discover">
        <span className={styles.discoverPill} aria-hidden="true">
          ↓
        </span>
        <span className={styles.discoverText}>Discover more</span>
      </Link>
    </section>
  );
}
