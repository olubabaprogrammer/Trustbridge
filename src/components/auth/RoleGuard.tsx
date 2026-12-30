"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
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
      <PageContainer className="py-10 sm:py-14">
        <Card className="text-sm text-ink-700" role="status">
          Checking your session…
        </Card>
      </PageContainer>
    );
  }

  if (status === "error") {
    return (
      <PageContainer className="py-10 sm:py-14">
        <Card className="space-y-3 border-danger-600/30" role="alert">
          <p className="text-sm text-danger-700">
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
        </Card>
      </PageContainer>
    );
  }

  if (!user) {
    return (
      <PageContainer className="py-10 sm:py-14">
        <Card className="space-y-3 text-sm text-ink-700" role="status">
          <p>You need to sign in first.</p>
          <Link
            href="/login"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Go to sign in
          </Link>
        </Card>
      </PageContainer>
    );
  }

  if (!isAllowed) {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="danger">Not allowed</Badge>
            <Badge variant="neutral">{roleLabels[user.role]} demo user</Badge>
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-medium text-ink-900">
              This page is not available for your role
            </h1>
            <p className="text-sm leading-6 text-ink-700">
              You are signed in as a {roleLabels[user.role].toLowerCase()}, so
              this part of the demo is hidden. Switch demo users if you want to
              explore a different role.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/login"
              className={buttonStyles({ variant: "outline", size: "sm" })}
            >
              Switch demo user
            </Link>
            <Link href="/orders" className={buttonStyles({ size: "sm" })}>
              Go to orders
            </Link>
          </div>
        </Card>
      </PageContainer>
    );
  }

  return <>{children}</>;
}
