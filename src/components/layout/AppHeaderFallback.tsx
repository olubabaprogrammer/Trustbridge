import Link from "next/link";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import styles from "./AppHeader.module.css";

export function AppHeaderFallback() {
  return (
    <>
      <AnnouncementBar />
      <header
        className={`${styles.header} ${styles.sticky}`}
        data-theme="light"
      >
        <div className={styles.row} data-reveal="nav">
          <Link
            href="/"
            className={styles.brand}
            aria-label="TrustBridge home"
          >
            TrustBridge
          </Link>
          <span className={styles.metaLabel}>Loading navigation…</span>
        </div>
      </header>
    </>
  );
}
