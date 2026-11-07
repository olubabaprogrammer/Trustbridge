"use client";

import Link from "next/link";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function NewOrderPage() {
  return (
    <RoleGuard allowedRoles={["seller"]}>
      <PageContainer width="narrow" className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warning">Coming in Block 4</Badge>
          <Badge variant="neutral">Seller only</Badge>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
            New order
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-ink-700">
            Sellers will create an order agreement with milestones, amounts and
            due dates here. This block is read-only, so the form is not built
            yet.
          </p>
        </div>
        <Card className="space-y-3">
          <p className="text-sm text-ink-700">
            Block 4 adds the seller agreement form and the buyer acceptance
            step. Nothing on this page changes an order yet.
          </p>
          <Link
            href="/orders"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Back to my orders
          </Link>
        </Card>
      </PageContainer>
    </RoleGuard>
  );
}
