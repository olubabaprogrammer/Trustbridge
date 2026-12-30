"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
import { demoLogin, resetDemo } from "@/api/auth";
import { getDemoUsers } from "@/api/users";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
import type { User, UserRole } from "@/types";

const roleOrder: UserRole[] = ["buyer", "seller", "reviewer"];

const roleLabels: Record<UserRole, string> = {
  buyer: "Buyer",
  seller: "Seller",
  reviewer: "Reviewer",
};

const roleVariants: Record<UserRole, BadgeVariant> = {
  buyer: "brand",
  seller: "success",
  reviewer: "warning",
};

type LoadState = "loading" | "ready" | "error";

export default function DemoLoginPage() {
  const router = useRouter();
  const { user, status, refresh } = useCurrentUser();
  const [users, setUsers] = useState<User[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [resetState, setResetState] = useState<"idle" | "working">("idle");
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getDemoUsers()
      .then((data) => {
        if (cancelled) return;
        setUsers(data);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setErrorMessage(
          error instanceof Error ? error.message : "Something went wrong.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  async function handleSelect(userId: string) {
    setSubmittingId(userId);
    setActionError(null);

    try {
      await demoLogin(userId);
      await refresh();
      router.push("/dashboard");
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : "Could not switch demo user.",
      );
      setSubmittingId(null);
    }
  }

  function handleRetry() {
    setLoadState("loading");
    setErrorMessage(null);
    setReloadToken((token) => token + 1);
  }

  async function handleReset() {
    if (!window.confirm("Reset all demo data? Real accounts are not affected.")) {
      return;
    }

    setResetState("working");
    setResetMessage(null);

    try {
      await resetDemo();
      setResetMessage("Demo data was reset. Real accounts were not touched.");
      setReloadToken((token) => token + 1);
    } catch (error: unknown) {
      setResetMessage(
        error instanceof Error ? error.message : "Could not reset demo data.",
      );
    } finally {
      setResetState("idle");
    }
  }

  return (
    <PageContainer width="narrow" className="py-8 sm:py-12 space-y-6">
      <header className="border-b border-line pb-5">
        <h1 className="text-3xl font-normal leading-[1.05] tracking-[-0.04em] text-ink-900 sm:text-4xl">
          Choose a{" "}
          <span className="font-serif italic tracking-[-0.02em] text-brand-700">
            demo account
          </span>
        </h1>
      </header>

      {status === "loading" ? (
        <div
          className="rounded-xl border border-line bg-surface-card px-4 py-3 text-xs text-ink-600"
          role="status"
        >
          Checking the current demo session…
        </div>
      ) : null}

      {user ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-card px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-medium text-ink-900">
              {user.fullName}
            </span>
            <Badge variant={roleVariants[user.role]}>
              {roleLabels[user.role]}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/orders"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-ink-700"
            >
              <span>Go to orders</span>
              <UpRightArrow className="h-2.5 w-2.5" />
            </Link>
            {user.realm === "demo" ? (
              <Button
                variant="outline"
                size="sm"
                disabled={resetState === "working"}
                onClick={() => {
                  void handleReset();
                }}
              >
                {resetState === "working" ? "Resetting…" : "Reset demo data"}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {resetMessage ? (
        <div
          className="rounded-xl border border-brand-600/30 bg-brand-50 px-4 py-3 text-xs font-medium text-brand-800"
          role="status"
        >
          {resetMessage}
        </div>
      ) : null}

      {actionError ? (
        <div
          className="rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-3 text-xs font-medium text-danger-700"
          role="alert"
        >
          {actionError}
        </div>
      ) : null}

      {loadState === "loading" ? (
        <div
          className="rounded-xl border border-line bg-surface-card px-4 py-4 text-xs text-ink-600"
          role="status"
        >
          Loading demo accounts…
        </div>
      ) : null}

      {loadState === "error" ? (
        <div className="space-y-3 rounded-xl border border-danger-600/30 bg-danger-50/40 p-5">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-ink-900">
              Could not load demo accounts
            </h2>
            <p className="text-xs text-ink-600">{errorMessage}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleRetry}>
            Try again
          </Button>
        </div>
      ) : null}

      {loadState === "ready" ? (
        <div className="space-y-6">
          {roleOrder.map((role) => {
            const roleUsers = users.filter((item) => item.role === role);

            if (roleUsers.length === 0) {
              return null;
            }

            return (
              <section key={role} className="space-y-2.5">
                <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
                  {roleLabels[role]} accounts
                </h2>

                <div className="flex flex-col gap-2">
                  {roleUsers.map((demoUser) => {
                    const isCurrent = user?.id === demoUser.id;
                    const isSubmitting = submittingId === demoUser.id;

                    return (
                      <div
                        key={demoUser.id}
                        className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-2.5 transition-colors ${
                          isCurrent
                            ? "border-brand-600 bg-brand-50"
                            : "border-line bg-surface hover:border-ink-500/40 hover:bg-surface-card"
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
                          <span className="truncate text-sm font-medium tracking-[-0.015em] text-ink-900">
                            {demoUser.fullName}
                          </span>
                          <span className="truncate text-xs text-ink-500">
                            {demoUser.email}
                          </span>
                        </div>

                        <button
                          type="button"
                          aria-label={`Use ${demoUser.fullName} demo account`}
                          disabled={isCurrent || submittingId !== null}
                          onClick={() => {
                            void handleSelect(demoUser.id);
                          }}
                          className={`group shrink-0 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-50 ${
                            isCurrent
                              ? "border border-line bg-surface-50 text-ink-700"
                              : "bg-ink-900 text-white hover:bg-ink-700 active:scale-[0.98]"
                          }`}
                        >
                          <span>
                            {isSubmitting
                              ? "Switching…"
                              : isCurrent
                              ? "Current user"
                              : "Use this account"}
                          </span>
                          {!isCurrent ? (
                            <UpRightArrow className="h-2.5 w-2.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          ) : null}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : null}
    </PageContainer>
  );
}
