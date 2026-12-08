"use client";

import { Suspense } from "react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { OrderAgreementForm } from "@/components/orders/OrderAgreementForm";
import { PageContainer } from "@/components/ui/PageContainer";
import { Card } from "@/components/ui/Card";

export default function NewOrderPage() {
  return (
    <RoleGuard allowedRoles={["seller"]}>
      <PageContainer width="narrow" className="space-y-6 pt-6">
        <div className="space-y-1 pb-4 border-b border-white/10">
          <span className="font-bubbledot text-xs text-white/50 tracking-wider">
            AGREEMENT · DRAFT
          </span>
          <h1 className="text-3xl font-mono font-bold tracking-tight text-white uppercase">
            New order agreement
          </h1>
          <p className="max-w-2xl text-xs sm:text-sm font-mono leading-relaxed text-ink-600">
            Create a draft for one of the demo buyers. Nothing is sent until you
            send the agreement from the order page.
          </p>
        </div>

        <Suspense fallback={<Card tone="dark" className="p-6 text-xs font-mono text-ink-600">Loading form…</Card>}>
          <OrderAgreementForm mode="create" />
        </Suspense>
      </PageContainer>
    </RoleGuard>
  );
}
