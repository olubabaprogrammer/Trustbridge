"use client";

import { Suspense } from "react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { OrderAgreementForm } from "@/components/orders/OrderAgreementForm";
import { PageContainer } from "@/components/ui/PageContainer";
import { Card } from "@/components/ui/Card";

export default function NewOrderPage() {
  return (
    <RoleGuard allowedRoles={["seller"]}>
      <PageContainer width="narrow" className="space-y-8 py-10 sm:py-14">
        <div className="space-y-2.5 border-b border-line pb-8">
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
            Agreement · Draft
          </span>
          <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
            New order agreement
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-600">
            Set out the work, price and milestones. Nothing is sent until you
            send the agreement from the order page.
          </p>
        </div>

        <Suspense fallback={<Card tone="dark" className="text-sm text-ink-600" role="status">Loading form…</Card>}>
          <OrderAgreementForm mode="create" />
        </Suspense>
      </PageContainer>
    </RoleGuard>
  );
}
