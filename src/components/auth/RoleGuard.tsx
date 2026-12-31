"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { NoticePage } from "@/components/ui/NoticePage";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageSkeleton } from "@/components/ui/Skeleton";
import type { UserRole } from "@/types";

const allRoles: readonly UserRole[] = ["buyer", "seller", "reviewer"];

const roleLabels: Record<UserRole, string> = {
  buyer: "Buyer",
  seller: "Seller",
  reviewer: "Reviewer",
};

type RoleGuardProps = {
  children: ReactNode;
  allowedRoles?: readonly UserRole[];
};

// MOVE TO BACKEND (replace with real auth in Block 10): this is a client-side
// guard for demo UX only. Every API route must enforce access independently.
export function RoleGuard({
  children,
  allowedRoles = allRoles,
}: RoleGuardProps) {
  const router = useRouter();
  const { user, status, refresh } = useCurrentUser();
  const isAllowed = user !== null && allowedRoles.includes(user.role);

  useEffect(() => {
    if (status === "ready" && !user) {
      router.replace("/login");
    }
  }, [router, status, user]);

  if (status === "loading") {
    return (
      <PageSkeleton label="Checking your session…" />
    );
  }

  if (status === "error") {
    return (
      <PageContainer>
        <ErrorPanel
          title="Could not check your session."
          actions={
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                void refresh();
              }}
            >
              Try again
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (!user) {
    return (
      <NoticePage
        title="Sign in first"
        actions={
          <Link href="/login" className={buttonStyles({ size: "lg" })}>
            Go to sign in
          </Link>
        }
      >
        You need to sign in before you can open this page.
      </NoticePage>
    );
  }

  if (!isAllowed) {
    return (
      <NoticePage
        title="This page is not for your role"
        actions={
          <>
            <Link href="/dashboard" className={buttonStyles({ size: "lg" })}>
              Go to dashboard
            </Link>
            {user.realm === "demo" ? (
              <Link
                href="/demo-login"
                className={buttonStyles({ variant: "outline", size: "lg" })}
              >
                Switch demo user
              </Link>
            ) : null}
          </>
        }
      >
        You are signed in as a {roleLabels[user.role].toLowerCase()}. Only{" "}
        {allowedRoles.map((role) => `${roleLabels[role].toLowerCase()}s`).join(" and ")}{" "}
        can open this page.
      </NoticePage>
    );
  }

  return <>{children}</>;
}
