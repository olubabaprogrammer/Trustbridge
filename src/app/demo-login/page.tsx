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

// MOVE TO BACKEND (replace with real auth in Block 10): this page is a demo
// account picker. It intentionally has no password or session protection.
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
        if (cancelled) {
          return;
        }

        setUsers(data);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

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
      router.push("/orders");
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
        error instanceof Error
          ? error.message
          : "The demo could not be reset. Try again shortly.",
      );
    } finally {
      setResetState("idle");
    }
  }

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-medium text-brand-600">Demo session</p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
            Choose a demo user
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-ink-700">
            This is the demo entrance. There is no password; picking an account
            tells the demo which role you want to explore. Need a real account?
            Use the login page instead.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
        <Card className="text-sm text-ink-700" role="status">
          Checking the current demo sessionâ€¦
        </Card>
      ) : null}

      {user ? (
        <Card className="flex flex-col gap-3 border-brand-100 bg-brand-50 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink-900">
              Signed in as {user.fullName}
            </p>
            <p className="mt-1 text-sm text-ink-700">
              Role: {roleLabels[user.role]}. Pick another account below to
              switch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/orders"
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              Go to orders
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
        </Card>
      ) : null}

      {resetMessage ? (
        <Card className="border-brand-100 bg-brand-50 text-sm text-brand-700" role="status">
          {resetMessage}
        </Card>
      ) : null}

      {actionError ? (
        <Card className="border-danger-600/30 text-sm text-danger-700" role="alert">
          {actionError}
        </Card>
      ) : null}

      {loadState === "loading" ? (
        <Card className="text-sm text-ink-700" role="status">
          Loading demo accountsâ€¦
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card className="space-y-3 border-danger-600/30">
          <div>
            <h2 className="text-base font-semibold text-ink-900">
              Could not load demo accounts
            </h2>
            <p className="mt-1 text-sm text-ink-700">{errorMessage}</p>
          </div>
          <Button variant="outline" onClick={handleRetry}>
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
                  <h2 className="text-lg font-semibold text-ink-900">
                    {roleLabels[role]} accounts
                  </h2>
                  <Badge variant={roleVariants[role]}>
                    {roleUsers.length}
                  </Badge>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {roleUsers.map((demoUser) => {
                    const isCurrent = user?.id === demoUser.id;
                    const isSubmitting = submittingId === demoUser.id;

                    return (
                      <Card
                        key={demoUser.id}
                        className="flex flex-col gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <h3 className="text-base font-semibold text-ink-900">
                              {demoUser.fullName}
                            </h3>
                            <p className="break-all text-xs text-ink-500">
                              {demoUser.email}
                            </p>
                          </div>
                          <Badge variant={roleVariants[demoUser.role]}>
                            {roleLabels[demoUser.role]}
                          </Badge>
                        </div>

                        <p className="text-sm text-ink-700">
                          {roleDescriptions[demoUser.role]}
                        </p>

                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                          {isCurrent ? (
                            <Badge variant="brand">Current demo user</Badge>
                          ) : (
                            <span className="text-xs text-ink-500">
                              No password required
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant={isCurrent ? "outline" : "primary"}
                            aria-label={`Use ${demoUser.fullName} demo account`}
                            disabled={isCurrent || submittingId !== null}
                            onClick={() => {
                              void handleSelect(demoUser.id);
                            }}
                          >
                            {isSubmitting
                              ? "Switchingâ€¦"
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
