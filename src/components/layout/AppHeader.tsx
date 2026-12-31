"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { UpRightArrow, RightArrow } from "@/components/landing/Icons";
import type { UserRole } from "@/types";
import styles from "./AppHeader.module.css";
import { washFor } from "./wash";

type NavItem = { href: string; label: string };

const homeItem: NavItem = { href: "/", label: "Home" };
const sellersItem: NavItem = { href: "/sellers", label: "Sellers" };

const roleNavItems: Record<UserRole, NavItem[]> = {
  buyer: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/orders", label: "My orders" },
    { href: "/inquiries", label: "Inquiries" },
  ],
  seller: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/orders", label: "My orders" },
    { href: "/inquiries", label: "Inquiries" },
    { href: "/orders/new", label: "New order" },
    { href: "/seller/track-record", label: "Track record" },
  ],
  reviewer: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/orders", label: "All orders" },
    { href: "/disputes", label: "Disputes" },
  ],
};

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }

  if (href === "/orders") {
    return (
      pathname === "/orders" ||
      (pathname.startsWith("/orders/") && !pathname.startsWith("/orders/new"))
    );
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function roleLabel(role: string): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, refresh, logout } = useCurrentUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const isHome = pathname === "/";
  const wash = washFor(pathname);
  const theme = isHome ? "dark" : "light";

  const navItems: NavItem[] = user
    ? [homeItem, sellersItem, ...roleNavItems[user.role]]
    : [homeItem, sellersItem];

  // Lock body scroll while mobile menu is open
  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === "Escape") setMenuOpen(false);
      };
      window.addEventListener("keydown", handleEscape);
      return () => {
        document.body.style.overflow = "unset";
        window.removeEventListener("keydown", handleEscape);
      };
    } else {
      document.body.style.overflow = "unset";
    }
  }, [menuOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    setSessionError(null);

    try {
      await logout();
      setMenuOpen(false);
      router.push("/login");
    } catch {
      setSessionError("Could not log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  const headerClassName = `${styles.header} ${
    isHome ? styles.fixed : styles.sticky
  }`;

  return (
    <>
      {wash ? (
        <div aria-hidden="true" className="page-wash" data-wash={wash} />
      ) : null}
      <header
        className={headerClassName}
        data-theme={theme}
        data-route={isHome ? "home" : "page"}
        data-wash={wash ?? undefined}
      >
        <div className={styles.row} data-reveal="nav">
          <Link
            href="/"
            className={styles.brand}
            aria-label="TrustBridge home"
            onClick={() => setMenuOpen(false)}
          >
            TrustBridge
          </Link>

          <nav aria-label="Main navigation" className={styles.pill}>
            {navItems.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.navLink} ${
                    active ? styles.navLinkActive : ""
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className={styles.controls}>
            {status === "loading" ? (
              <span className={styles.metaLabel}>Checking session…</span>
            ) : status === "error" ? (
              <div className={styles.guestControls} role="alert">
                <span className={styles.sessionNotice}>
                  Could not check your session.
                </span>
                <button
                  type="button"
                  className={styles.smallPill}
                  onClick={() => void refresh()}
                >
                  Try again
                </button>
              </div>
            ) : user ? (
              <div className={styles.userControls}>
                <div className={styles.userText}>
                  <p className={styles.userName} title={user.fullName}>
                    {user.fullName}
                  </p>
                  <p className={styles.userMeta}>
                    {roleLabel(user.role)} · {user.realm}
                  </p>
                </div>

                {user.realm === "demo" ? (
                  <Link href="/demo-login" className={styles.smallPill}>
                    Switch demo
                  </Link>
                ) : null}

                <button
                  type="button"
                  className={styles.smallPill}
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                >
                  {loggingOut ? "…" : "Log out"}
                </button>
              </div>
            ) : (
              <div className={styles.guestControls}>
                <Link href="/login" className={styles.loginLink}>
                  Log in
                </Link>
                <Link href="/demo-login" className={styles.cta}>
                  <span className={styles.ctaLabel}>Try the demo</span>
                  <span className={styles.ctaArrow}>
                    <UpRightArrow className={styles.ctaIcon} />
                  </span>
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            className={styles.hamburger}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X className={styles.hamburgerIcon} />
            ) : (
              <Menu className={styles.hamburgerIcon} />
            )}
          </button>
        </div>
      </header>

      {menuOpen ? (
        <div
          id="mobile-navigation"
          role="dialog"
          aria-modal="true"
          className={styles.overlay}
        >
          <div>
            <p className={styles.overlayLabel}>Navigation</p>
            <nav aria-label="Mobile navigation" className={styles.overlayNav}>
              {navItems.map((item) => {
                const active = isActivePath(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`${styles.overlayLink} ${
                      active ? styles.overlayLinkActive : ""
                    }`}
                  >
                    <span>{item.label}</span>
                    {active ? (
                      <RightArrow className={styles.overlayArrow} />
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className={styles.overlayActions}>
            {status === "error" ? (
              <div className={styles.overlayUser} role="alert">
                <p className={styles.overlayUserName}>
                  Could not check your session.
                </p>
                <button
                  type="button"
                  className={styles.overlayPill}
                  onClick={() => void refresh()}
                >
                  Try again
                </button>
              </div>
            ) : user ? (
              <>
                <div className={styles.overlayUser}>
                  <p className={styles.overlayUserName}>{user.fullName}</p>
                  <p className={styles.overlayUserMeta}>
                    {roleLabel(user.role)} · {user.realm}
                  </p>
                </div>
                {user.realm === "demo" ? (
                  <Link
                    href="/demo-login"
                    onClick={() => setMenuOpen(false)}
                    className={styles.overlayPill}
                  >
                    Switch demo
                  </Link>
                ) : null}
                <button
                  type="button"
                  className={styles.overlayPill}
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                >
                  {loggingOut ? "…" : "Log out"}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/demo-login"
                  onClick={() => setMenuOpen(false)}
                  className={styles.overlayCta}
                >
                  <span>Try the demo</span>
                  <UpRightArrow className={styles.overlayCtaIcon} />
                </Link>
                <div className={styles.overlayRow}>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className={styles.overlayPill}
                  >
                    Log in
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMenuOpen(false)}
                    className={styles.overlayPill}
                  >
                    Sign up
                  </Link>
                </div>
              </>
            )}
            <p className={styles.overlayFooter}>
              Verified commerce and protected payments for bespoke fashion.
            </p>
          </div>
        </div>
      ) : null}

      {sessionError ? (
        <div className={styles.sessionError} role="alert">
          {sessionError}
        </div>
      ) : null}
    </>
  );
}
