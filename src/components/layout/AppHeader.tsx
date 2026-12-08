"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Menu, X } from "lucide-react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { ScrollProgress } from "@/components/landing/ScrollProgress";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { UserRole } from "@/types";

type NavItem = { href: string; label: string };

const homeItem: NavItem = { href: "/", label: "Home" };
const sellersItem: NavItem = { href: "/sellers", label: "Sellers" };

const roleNavItems: Record<UserRole, NavItem[]> = {
  buyer: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/orders", label: "My orders" },
  ],
  seller: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/orders", label: "My orders" },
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
  const { user, status, logout } = useCurrentUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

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

  return (
    <>
      <AnnouncementBar />

      <header className="sticky top-0 z-50 h-[88px] border-b border-line bg-lichen/90 backdrop-blur-[10px]">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 focus-visible:ring-offset-2 focus-visible:ring-offset-lichen"
            onClick={() => setMenuOpen(false)}
          >
            <span className="flex h-9 w-9 items-center justify-center bg-ink text-xs font-semibold tracking-tight text-lichen">
              TB
            </span>
            <span className="text-base font-semibold tracking-tight text-ink">
              TrustBridge
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden min-[900px]:flex items-center">
            <nav aria-label="Main navigation" className="flex items-center gap-1">
              {navItems.map((item) => {
                const active = isActivePath(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors",
                      active
                        ? "bg-ink text-lichen"
                        : "text-ink/70 hover:bg-ink/5 hover:text-ink",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Desktop account controls */}
          <div className="hidden min-[900px]:flex items-center gap-3">
            {status === "loading" ? (
              <span className="t-label text-mid">Checking…</span>
            ) : user ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-sm font-semibold text-ink">
                    {user.fullName}
                  </p>
                  <p className="t-label text-mid">
                    {roleLabel(user.role)} · {user.realm}
                  </p>
                </div>

                {user.realm === "demo" && (
                  <Link
                    href="/demo-login"
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Switch demo
                  </Link>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                >
                  {loggingOut ? "…" : "Log out"}
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className={buttonStyles({ variant: "ghost", size: "sm" })}
                >
                  Log in
                </Link>
                <Link
                  href="/demo-login"
                  className="group inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-lichen transition-colors hover:bg-ink/90"
                >
                  <span>Try the demo</span>
                  <ChevronRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="hidden h-10 w-10 items-center justify-center rounded-full border border-line text-ink transition-colors hover:bg-ink/5 max-[899px]:inline-flex"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <ScrollProgress />
      </header>

      {/* Full-screen mobile menu overlay */}
      {menuOpen && (
        <div
          id="mobile-navigation"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 flex flex-col justify-between bg-lichen p-6 pt-28 text-ink transition-opacity duration-200 min-[900px]:hidden"
        >
          <div>
            <p className="t-label mb-4 text-mid">Navigation</p>
            <div className="flex flex-col">
              {navItems.map((item) => {
                const active = isActivePath(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between border-b border-line py-4 text-3xl font-bold tracking-tight transition-colors",
                      active
                        ? "underline decoration-2 underline-offset-8"
                        : "text-ink/70 hover:text-ink",
                    )}
                  >
                    <span>{item.label}</span>
                    {active && <ChevronRight className="h-6 w-6 text-ink" />}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 pt-6">
            {user ? (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {user.fullName}
                  </p>
                  <p className="t-label text-mid">
                    {roleLabel(user.role)} · {user.realm}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full text-center"
                  onClick={() => void handleLogout()}
                >
                  Log out
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <Link
                  href="/demo-login"
                  onClick={() => setMenuOpen(false)}
                  className="group flex items-center justify-between rounded-full bg-ink px-5 py-3.5 text-base font-semibold text-lichen"
                >
                  <span>Try the demo</span>
                  <ChevronRight className="h-5 w-5 transition-transform duration-150 group-hover:translate-x-1.5" />
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className={buttonStyles({
                      variant: "outline",
                      size: "md",
                      className: "w-full",
                    })}
                  >
                    Log in
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMenuOpen(false)}
                    className={buttonStyles({
                      variant: "secondary",
                      size: "md",
                      className: "w-full",
                    })}
                  >
                    Sign up
                  </Link>
                </div>
              </div>
            )}
            <p className="t-label pt-2 text-center text-mid">
              Verified commerce and protected payments for bespoke fashion.
            </p>
          </div>
        </div>
      )}

      {/* Session error message */}
      {sessionError && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-2 text-xs font-semibold text-danger-700 shadow-xl">
          {sessionError}
        </div>
      )}
    </>
  );
}
