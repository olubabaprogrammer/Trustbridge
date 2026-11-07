"use client";

import Link from "next/link";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function DisputesPage() {
  return (
    <RoleGuard allowedRoles={["reviewer"]}>
      <PageContainer width="narrow" className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warning">Coming in Block 7</Badge>
          <Badge variant="neutral">Reviewer only</Badge>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
            Disputes
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-ink-700">
            Reviewers will see disputed orders and record an independent
            decision here. This block is read-only, so there are no decision
            controls yet.
          </p>
        </div>
        <Card className="space-y-3">
          <p className="text-sm text-ink-700">
            Block 7 adds the dispute queue, evidence review and simulated
            release or refund decisions. No real money moves.
          </p>
          <Link
            href="/orders"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Back to all orders
          </Link>
        </Card>
      </PageContainer>
    </RoleGuard>
  );
}
