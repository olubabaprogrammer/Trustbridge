"use client";

import { RoleGuard } from "@/components/auth/RoleGuard";
import { OrderAgreementForm } from "@/components/orders/OrderAgreementForm";
import { PageContainer } from "@/components/ui/PageContainer";

export default function NewOrderPage() {
  return (
    <RoleGuard allowedRoles={["seller"]}>
      <PageContainer width="narrow" className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
            New order agreement
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-ink-700">
            Create a draft for one of the demo buyers. Nothing is sent until you
            send the agreement from the order page.
          </p>
        </div>

        <OrderAgreementForm mode="create" />
      </PageContainer>
    </RoleGuard>
  );
}
