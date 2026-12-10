"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ANNOUNCEMENT,
  AnnouncementBar,
} from "@/components/layout/AnnouncementBar";
import styles from "./AppHeader.module.css";

export function AppHeaderFallback() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const headerClassName = `${styles.header} ${
    isHome ? styles.fixed : styles.sticky
  }`;

  return (
    <>
      {isHome ? null : <AnnouncementBar />}

      <header
        className={headerClassName}
        data-theme={isHome ? "dark" : "light"}
        data-route={isHome ? "home" : "page"}
      >
        {isHome ? (
          <p className={styles.bannerTag} data-reveal="banner">
            {ANNOUNCEMENT}
          </p>
        ) : null}

        <div className={styles.row} data-reveal="nav">
          <Link href="/" className={styles.brand} aria-label="TrustBridge home">
            TrustBridge
          </Link>
          <span className={styles.metaLabel}>Loading navigation…</span>
        </div>
      </header>
    </>
  );
}
