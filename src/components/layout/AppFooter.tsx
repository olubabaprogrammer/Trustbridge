import Link from "next/link";
import { ANNOUNCEMENT } from "@/components/layout/AnnouncementBar";
import styles from "./AppFooter.module.css";

export function AppFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="TrustBridge home">
          <span className={styles.mark} aria-hidden="true">
            TB
          </span>
          <span className={styles.wordmark}>TrustBridge</span>
        </Link>

        <nav aria-label="Footer navigation" className={styles.links}>
          <Link href="/sellers" className={styles.link}>
            Sellers
          </Link>
          <Link href="/demo-login" className={styles.link}>
            Demo
          </Link>
          <Link href="/login" className={styles.link}>
            Log in
          </Link>
        </nav>
      </div>
      <p className={styles.notice}>{ANNOUNCEMENT}</p>
    </footer>
  );
}
