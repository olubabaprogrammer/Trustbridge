"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { demoLogin, resetDemo } from "@/api/auth";
import { getDemoUsers } from "@/api/users";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { DisplayTitle, TitleAccent } from "@/components/ui/DisplayTitle";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { Modal } from "@/components/ui/Modal";
import { PageContainer } from "@/components/ui/PageContainer";
import { OpenRowsSkeleton } from "@/components/ui/Skeleton";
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

const roleNotes: Record<UserRole, string> = {
  buyer: "Request quotes, fund orders and approve milestones.",
  seller: "Create agreements, submit work and build a track record.",
  reviewer: "Read both sides of a dispute and make the final decision.",
};

type LoadState = "loading" | "ready" | "error";

export default function DemoLoginPage() {
  const router = useRouter();
  const { user, refresh } = useCurrentUser();
  const [users, setUsers] = useState<User[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [resetState, setResetState] = useState<"idle" | "working">("idle");
  const [resetMessage, setResetMessage] = useState<{
    variant: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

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
          error instanceof ApiError ? error.message : "Check your connection and try again.",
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
        error instanceof ApiError ? error.message : "Could not switch demo user. Check your connection and try again.",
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
    setResetState("working");
    setResetMessage(null);

    try {
      await resetDemo();
      setResetMessage({
        variant: "success",
        text: "Demo data was reset. Real accounts were not touched.",
      });
      setReloadToken((token) => token + 1);
    } catch (error: unknown) {
      setResetMessage({
        variant: "error",
        text:
          error instanceof ApiError ? error.message : "Could not reset demo data. Check your connection and try again.",
      });
    } finally {
      setResetState("idle");
    }
  }

  return (
    <PageContainer className="space-y-10 lg:space-y-14">
      <header>
        <DisplayTitle>
          Choose a <TitleAccent>demo account</TitleAccent>
        </DisplayTitle>
        <p className="mt-3 max-w-xl text-pretty text-base leading-6 text-ink-600 lg:mt-5 lg:text-lg lg:leading-7">
          Each role sees different orders and actions. All payments are
          simulated.
        </p>
      </header>

            {user ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-surface-card p-5 sm:px-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-base text-ink-900">
              Signed in as {user.fullName}
            </span>
            <Badge variant={roleVariants[user.role]}>
              {roleLabels[user.role]}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard" className={buttonStyles({ size: "lg" })}>
              Go to dashboard
            </Link>
            {user.realm === "demo" ? (
              <Button
                variant="outline"
                size="lg"
                disabled={resetState === "working"}
                onClick={() => setConfirmingReset(true)}
              >
                {resetState === "working" ? "Resetting…" : "Reset demo data"}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {resetMessage ? (
        <Alert variant={resetMessage.variant}>{resetMessage.text}</Alert>
      ) : null}

      {actionError ? <Alert variant="error">{actionError}</Alert> : null}

      {loadState === "loading" ? (
        <OpenRowsSkeleton label="Loading demo accounts…" rows={5} />
      ) : null}

      {loadState === "error" ? (
        <ErrorPanel
          title="Could not load demo accounts"
          actions={
            <Button variant="outline" size="lg" onClick={handleRetry}>
              Try again
            </Button>
          }
        >
          {errorMessage}
        </ErrorPanel>
      ) : null}

      {loadState === "ready" ? (
        <div className="space-y-12 lg:space-y-16">
          {roleOrder.map((role) => {
            const roleUsers = users.filter((item) => item.role === role);

            if (roleUsers.length === 0) {
              return null;
            }

            return (
              <section
                key={role}
                className="grid gap-x-16 gap-y-4 border-t border-line pt-6 lg:grid-cols-12"
              >
                <div className="lg:col-span-4">
                  <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
                    {roleLabels[role]}
                  </h2>
                  <p className="mt-1 max-w-xs text-pretty text-base leading-6 text-ink-600">
                    {roleNotes[role]}
                  </p>
                </div>

                <ul className="divide-y divide-line lg:col-span-8">
                  {roleUsers.map((demoUser) => {
                    const isCurrent = user?.id === demoUser.id;
                    const isSubmitting = submittingId === demoUser.id;

                    return (
                      <li
                        key={demoUser.id}
                        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0"
                      >
                        <div className="min-w-0">
                          <p className="text-lg font-medium tracking-[-0.02em] text-ink-900">
                            {demoUser.fullName}
                          </p>
                          <p className="text-sm text-ink-600 [overflow-wrap:anywhere]">
                            {demoUser.email}
                          </p>
                        </div>

                        <Button
                          variant={isCurrent ? "secondary" : "outline"}
                          size="lg"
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
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}

      {confirmingReset ? (
        <Modal
          isOpen
          onClose={() => setConfirmingReset(false)}
          title="Reset all demo data?"
        >
          <p className="text-base leading-6 text-ink-600">
            Demo orders, inquiries and disputes go back to how they started.
            Real accounts are not affected.
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={() => setConfirmingReset(false)}>
              Keep my changes
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmingReset(false);
                void handleReset();
              }}
            >
              Yes, reset demo
            </Button>
          </div>
        </Modal>
      ) : null}
    </PageContainer>
  );
}
