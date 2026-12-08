"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { demoLogin, resetDemo } from "@/api/auth";
import { getUsers } from "@/api/users";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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

const roleDescriptions: Record<UserRole, string> = {
  buyer: "Sees the orders where they are the buyer.",
  seller: "Sees the orders where they are the seller.",
  reviewer: "Sees all orders and the disputes workspace.",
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

    getUsers()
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
    <PageContainer className="space-y-6 pt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="space-y-1">
          <p className="text-xs font-mono font-medium text-accent-orange uppercase tracking-wider">
            Demo workspace
          </p>
          <h1 className="text-3xl font-mono font-bold tracking-tight text-white uppercase">
            Choose a demo account
          </h1>
          <p className="text-xs sm:text-sm font-mono leading-relaxed text-ink-600">
            Pick a buyer, seller or reviewer to explore TrustBridge.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/login"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Real login
          </Link>
          <Badge variant="warning">Demo login only</Badge>
        </div>
      </div>

      {status === "loading" ? (
        <Card tone="dark" className="p-4 text-xs font-mono text-ink-600" role="status">
          Checking the current demo session…
        </Card>
      ) : null}

      {user ? (
        <Card tone="inner" className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border border-black/5 rounded-2xl">
          <div>
            <p className="text-sm font-mono font-bold text-black">
              Signed in as {user.fullName}
            </p>
            <p className="mt-0.5 text-xs font-mono text-black/70">
              Role: {roleLabels[user.role]}. Pick another account below to switch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/orders"
              className={buttonStyles({ variant: "white", size: "sm" })}
            >
              Go to orders
            </Link>
            {user.realm === "demo" ? (
              <Button
                variant="outline"
                size="sm"
                className="bg-white/80 text-black border-black/20"
                disabled={resetState === "working"}
                onClick={() => {
                  void handleReset();
                }}
              >
                {resetState === "working" ? "Resetting…" : "Reset demo data"}
              </Button>
            ) : null}
          </div>
        </Card>
      ) : null}

      {resetMessage ? (
        <Card tone="dark" className="p-4 border-accent-orange/30 text-xs font-mono text-accent-orange" role="status">
          {resetMessage}
        </Card>
      ) : null}

      {actionError ? (
        <Card tone="dark" className="p-4 border-danger-600/30 text-xs font-mono text-danger-600" role="alert">
          {actionError}
        </Card>
      ) : null}

      {loadState === "loading" ? (
        <Card tone="dark" className="p-6 text-xs font-mono text-ink-600" role="status">
          Loading demo accounts…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card tone="dark" className="p-6 space-y-3 border-danger-600/30">
          <div>
            <h2 className="text-sm font-mono font-semibold text-white">
              Could not load demo accounts
            </h2>
            <p className="mt-1 text-xs font-mono text-ink-600">{errorMessage}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleRetry}>
            Try again
          </Button>
        </Card>
      ) : null}

      {loadState === "ready"
        ? roleOrder.map((role) => {
            const roleUsers = users.filter((item) => item.role === role);

            if (roleUsers.length === 0) {
              return null;
            }

            return (
              <section key={role} className="space-y-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-mono font-semibold text-white">
                    {roleLabels[role]} accounts
                  </h2>
                  <Badge variant={roleVariants[role]}>
                    {roleUsers.length}
                  </Badge>
                </div>

                <div className="grid gap-2 sm:gap-3 md:grid-cols-2">
                  {roleUsers.map((demoUser) => {
                    const isCurrent = user?.id === demoUser.id;
                    const isSubmitting = submittingId === demoUser.id;

                    return (
                      <Card
                        key={demoUser.id}
                        tone="dark"
                        className="p-5 flex flex-col justify-between gap-4 bg-surface-card border border-white/10 rounded-2xl"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <h3 className="text-base font-mono font-bold text-white">
                              {demoUser.fullName}
                            </h3>
                            <p className="break-all text-xs font-mono text-ink-500">
                              {demoUser.email}
                            </p>
                          </div>
                          <Badge variant={roleVariants[demoUser.role]}>
                            {roleLabels[demoUser.role]}
                          </Badge>
                        </div>

                        <p className="text-xs font-mono text-ink-600 leading-relaxed">
                          {roleDescriptions[demoUser.role]}
                        </p>

                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                          {isCurrent ? (
                            <Badge variant="brand">Current demo user</Badge>
                          ) : (
                            <span className="text-[11px] font-mono text-ink-500">
                              No password required
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant={isCurrent ? "outline" : "white"}
                            aria-label={`Use ${demoUser.fullName} demo account`}
                            disabled={isCurrent || submittingId !== null}
                            onClick={() => {
                              void handleSelect(demoUser.id);
                            }}
                          >
                            {isSubmitting
                              ? "Switching…"
                              : isCurrent
                              ? "Current user"
                              : "Use this account"}
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })
        : null}
    </PageContainer>
  );
}
