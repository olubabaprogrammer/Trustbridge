"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
import { cn } from "@/lib/cn";
import type { UserRole } from "@/types";

type NavItem = { href: string; label: string };

const homeItem: NavItem = { href: "/", label: "Home" };
const sellersItem: NavItem = { href: "/sellers", label: "Sellers" };

const roleNavItems: Record<UserRole, NavItem[]> = {
  buyer: [{ href: "/orders", label: "My orders" }],
  seller: [
    { href: "/orders", label: "My orders" },
    { href: "/orders/new", label: "New order" },
    { href: "/seller/track-record", label: "Track record" },
  ],
  reviewer: [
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
  const { user, status, logout, refresh } = useCurrentUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const navItems: NavItem[] = user
    ? [homeItem, sellersItem, ...roleNavItems[user.role]]
    : [homeItem, sellersItem];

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

  return (
    <>
      <div className="border-b border-warning-600/20 bg-warning-50 px-4 py-2 text-center text-xs font-medium text-warning-700 sm:text-sm">
        Simulated payment, no real money. TrustBridge is a portfolio demo.
      </div>
      <header className="border-b border-line bg-surface">
        <PageContainer className="flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            onClick={() => setMenuOpen(false)}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              TB
            </span>
            <span className="text-lg font-semibold tracking-tight text-ink-900">
              TrustBridge
            </span>
          </Link>

          <div className="hidden items-center gap-3 md:flex">
            <nav aria-label="Main navigation">
              <ul className="flex items-center gap-1">
                {navItems.map((item) => {
                  const active = isActivePath(pathname, item.href);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "block rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-brand-50 text-brand-700"
                            : "text-ink-700 hover:bg-canvas",
                        )}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <span className="h-6 w-px bg-line" aria-hidden="true" />

            {status === "loading" ? (
              <span className="text-xs text-ink-500">Checking session…</span>
            ) : status === "error" ? null : user ? (
              <div className="flex items-center gap-2">
                <div className="hidden text-right lg:block">
                  <p className="text-xs font-medium text-ink-900">
                    {user.fullName}
                  </p>
                  <p className="text-[11px] uppercase tracking-wide text-ink-500">
                    {roleLabel(user.role)} · {user.realm}
                  </p>
                </div>
                {user.realm === "demo" ? (
                  <Link
                    href="/demo-login"
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Switch demo user
                  </Link>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={loggingOut}
                  onClick={() => {
                    void handleLogout();
                  }}
                >
                  {loggingOut ? "Logging out…" : "Log out"}
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  Sign up
                </Link>
                <Link
                  href="/demo-login"
                  className={buttonStyles({ size: "sm" })}
                >
                  Try the demo
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-700 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="h-5 w-5"
            >
              {menuOpen ? (
                <path d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </PageContainer>

        {status === "error" ? (
          <PageContainer>
            <div
              className="flex flex-wrap items-center gap-2 py-2"
              role="alert"
            >
              <p className="text-xs font-medium text-danger-700">
                Could not check your session.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void refresh();
                }}
              >
                Try again
              </Button>
            </div>
          </PageContainer>
        ) : null}

        {sessionError ? (
          <PageContainer>
            <p className="py-2 text-xs font-medium text-danger-700" role="alert">
              {sessionError}
            </p>
          </PageContainer>
        ) : null}

        {menuOpen ? (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="border-t border-line md:hidden"
          >
            <PageContainer className="space-y-3 py-3">
              <ul className="space-y-1">
                {navItems.map((item) => {
                  const active = isActivePath(pathname, item.href);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "block rounded-lg px-3 py-2 text-sm font-medium",
                          active
                            ? "bg-brand-50 text-brand-700"
                            : "text-ink-700 hover:bg-canvas",
                        )}
                        onClick={() => setMenuOpen(false)}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="space-y-3 border-t border-line pt-3">
                {status === "loading" ? (
                  <p className="text-sm text-ink-500">Checking session…</p>
                ) : status === "error" ? null : user ? (
                  <>
                    <div>
                      <p className="text-sm font-medium text-ink-900">
                        {user.fullName}
                      </p>
                      <p className="text-xs text-ink-500">
                        {roleLabel(user.role)} · {user.realm} session
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {user.realm === "demo" ? (
                        <Link
                          href="/demo-login"
                          className={buttonStyles({
                            variant: "outline",
                            size: "sm",
                          })}
                          onClick={() => setMenuOpen(false)}
                        >
                          Switch demo user
                        </Link>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={loggingOut}
                        onClick={() => {
                          void handleLogout();
                        }}
                      >
                        {loggingOut ? "Logging out…" : "Log out"}
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/login"
                      className={buttonStyles({ variant: "outline", size: "sm" })}
                      onClick={() => setMenuOpen(false)}
                    >
                      Log in
                    </Link>
                    <Link
                      href="/signup"
                      className={buttonStyles({ variant: "secondary", size: "sm" })}
                      onClick={() => setMenuOpen(false)}
                    >
                      Sign up
                    </Link>
                    <Link
                      href="/demo-login"
                      className={buttonStyles({ size: "sm" })}
                      onClick={() => setMenuOpen(false)}
                    >
                      Try the demo
                    </Link>
                  </div>
                )}
              </div>
            </PageContainer>
          </nav>
        ) : null}
      </header>
    </>
  );
}
