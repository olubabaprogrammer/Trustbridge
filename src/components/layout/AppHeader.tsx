"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Menu, X } from "lucide-react";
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
  const { user, status, logout, refresh } = useCurrentUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [isDarkSection, setIsDarkSection] = useState(false);

  const navItems: NavItem[] = user
    ? [homeItem, sellersItem, ...roleNavItems[user.role]]
    : [homeItem, sellersItem];

  // Track scroll position to flip logo/hamburger to black over pale sections
  useEffect(() => {
    function handleScroll() {
      const threshold = window.innerHeight * 0.7;
      const paleEnd = window.innerHeight * 2.8;
      if (pathname === "/") {
        const y = window.scrollY;
        setIsDarkSection(y > threshold && y < paleEnd);
      } else {
        setIsDarkSection(false);
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pathname]);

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
      {/* Top Demo Banner */}
      <div className="border-b border-warning-600/30 bg-warning-50/90 backdrop-blur-xs px-4 py-1.5 text-center text-xs font-mono font-medium text-warning-600">
        Simulated payment, no real money. TrustBridge is a portfolio demo.
      </div>

      {/* Floating Modern Header */}
      <header className="sticky top-0 left-0 right-0 z-50 px-4 sm:px-6 lg:px-10 py-3.5 transition-colors duration-200">
        <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
          {/* Left: Restyled Logo */}
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-orange"
            onClick={() => setMenuOpen(false)}
          >
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl font-mono text-xs font-bold transition-colors shadow-xs",
                isDarkSection
                  ? "bg-black text-white"
                  : "bg-white text-black group-hover:bg-accent-orange group-hover:text-white",
              )}
            >
              TB
            </span>
            <span
              className={cn(
                "text-base font-mono font-bold tracking-tight transition-colors",
                isDarkSection ? "text-black" : "text-white",
              )}
            >
              TrustBridge
            </span>
          </Link>

          {/* Center (Desktop only, lg+): White Rounded Pill */}
          <div className="hidden lg:flex items-center">
            <nav
              aria-label="Main navigation"
              className="bg-white rounded-xl shadow-lg p-1.5 flex items-center gap-1 border border-black/5"
            >
              {navItems.map((item) => {
                const active = isActivePath(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "px-3.5 py-1.5 text-xs font-mono font-medium rounded-lg transition-all",
                      active
                        ? "bg-black text-white shadow-xs font-semibold"
                        : "text-black/70 hover:text-black hover:bg-black/5",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: CTA / Account controls */}
          <div className="hidden md:flex items-center gap-3">
            {status === "loading" ? (
              <span className="text-xs font-mono text-ink-500">Checking…</span>
            ) : user ? (
              <div className="flex items-center gap-2.5">
                <div className="text-right">
                  <p
                    className={cn(
                      "text-xs font-mono font-semibold",
                      isDarkSection ? "text-black" : "text-white",
                    )}
                  >
                    {user.fullName}
                  </p>
                  <p
                    className={cn(
                      "text-[10px] font-mono uppercase tracking-wider",
                      isDarkSection ? "text-black/60" : "text-ink-500",
                    )}
                  >
                    {roleLabel(user.role)} · {user.realm}
                  </p>
                </div>

                {user.realm === "demo" && (
                  <Link
                    href="/demo-login"
                    className={buttonStyles({
                      variant: isDarkSection ? "outline" : "secondary",
                      size: "sm",
                    })}
                  >
                    Switch demo
                  </Link>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  className={isDarkSection ? "text-black hover:bg-black/10" : ""}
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
                  className={buttonStyles({
                    variant: isDarkSection ? "outline" : "ghost",
                    size: "sm",
                    className: isDarkSection ? "text-black border-black/20" : "",
                  })}
                >
                  Log in
                </Link>
                <Link
                  href="/demo-login"
                  className={cn(
                    "group inline-flex items-center gap-2.5 rounded-xl px-4 py-2 text-xs font-mono font-medium transition-all duration-150 active:scale-[0.98]",
                    isDarkSection
                      ? "bg-black text-white hover:bg-neutral-800"
                      : "bg-white text-black shadow-md hover:bg-neutral-100",
                  )}
                >
                  <span>Try the demo</span>
                  <span
                    className={cn(
                      "flex items-center justify-center w-5 h-5 rounded-md transition-transform group-hover:translate-x-0.5",
                      isDarkSection
                        ? "bg-accent-orange text-white"
                        : "bg-black text-white",
                    )}
                  >
                    <ChevronRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-md transition-all md:hidden",
              isDarkSection
                ? "border-black/20 bg-black/5 text-black"
                : "border-white/10 bg-white/10 text-white",
            )}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X className="w-5 h-5 transition-transform duration-300 rotate-90 scale-100" />
            ) : (
              <Menu className="w-5 h-5 transition-transform duration-300" />
            )}
          </button>
        </div>
      </header>

      {/* Full-screen Mobile Menu Overlay */}
      {menuOpen && (
        <div
          id="mobile-navigation"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/95 backdrop-blur-xl flex flex-col justify-between p-6 pt-24 md:hidden transition-opacity duration-300"
        >
          {/* Links list */}
          <div className="space-y-3">
            <p className="text-[11px] font-mono tracking-widest uppercase text-white/40 mb-4">
              Navigation
            </p>
            {navItems.map((item, idx) => {
              const active = isActivePath(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  style={{ animationDelay: `${150 + idx * 70}ms` }}
                  className={cn(
                    "flex items-center justify-between w-full px-4 py-3.5 rounded-xl text-xl font-mono transition-all animate-fade-up",
                    active
                      ? "bg-white/10 text-white font-semibold"
                      : "text-white/60 hover:text-white hover:bg-white/5",
                  )}
                >
                  <span>{item.label}</span>
                  {active && <ChevronRight className="w-5 h-5 text-accent-orange" />}
                </Link>
              );
            })}
          </div>

          {/* Bottom user / CTA controls */}
          <div className="space-y-4 pt-6 border-t border-white/10">
            {user ? (
              <div className="space-y-3">
                <div className="px-2">
                  <p className="text-sm font-mono font-semibold text-white">
                    {user.fullName}
                  </p>
                  <p className="text-xs font-mono text-white/40 uppercase">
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
                  className="flex items-center justify-between w-full px-5 py-3.5 bg-white text-black font-mono font-medium rounded-xl text-base shadow-lg active:scale-[0.98] transition-transform"
                >
                  <span>Try the demo</span>
                  <span className="w-6 h-6 rounded-md bg-black text-white flex items-center justify-center">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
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
            <p className="text-center text-[10px] font-mono text-white/30 pt-2">
              Verified commerce and protected payments for bespoke fashion.
            </p>
          </div>
        </div>
      )}

      {/* Session error message */}
      {sessionError && (
        <div className="fixed bottom-4 right-4 z-50 bg-danger-50 border border-danger-600/30 text-danger-600 px-4 py-2 rounded-xl text-xs font-mono shadow-xl">
          {sessionError}
        </div>
      )}
    </>
  );
}
