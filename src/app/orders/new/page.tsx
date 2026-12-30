"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { fetchInquiry } from "@/api/inquiries";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { OrderAgreementForm } from "@/components/orders/OrderAgreementForm";
import { PageContainer } from "@/components/ui/PageContainer";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Inquiry } from "@/types";

function FormLoading() {
  return (
    <Card className="text-sm text-ink-600" role="status">
      Loading form…
    </Card>
  );
}

function NewOrderForm() {
  const inquiryId = useSearchParams().get("inquiryId");

  return inquiryId ? (
    <InquiryOrderForm key={inquiryId} inquiryId={inquiryId} />
  ) : (
    <OrderAgreementForm mode="create" />
  );
}

function InquiryOrderForm({ inquiryId }: { inquiryId: string }) {
  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetchInquiry(inquiryId)
      .then((data) => {
        if (!cancelled) setInquiry(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [inquiryId, reloadToken]);

  if (failed) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-[28px] border border-danger-600 bg-danger-50 p-6 text-danger-700"
      >
        <h2 className="text-sm font-medium">Could not load the inquiry</h2>
        <p className="text-xs">
          Try again, or go back and open the inquiry from your list.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFailed(false);
              setReloadToken((token) => token + 1);
            }}
          >
            Try again
          </Button>
          <Link
            href="/inquiries"
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            Back to inquiries
          </Link>
        </div>
      </div>
    );
  }

  if (!inquiry) {
    return <FormLoading />;
  }

  if (inquiry.orderId) {
    return (
      <Card tone="inner" className="space-y-3">
        <h2 className="text-lg font-medium text-ink-900">
          This inquiry already has an order
        </h2>
        <Link
          href={`/orders/${inquiry.orderId}`}
          className={buttonStyles({ size: "sm" })}
        >
          View order
        </Link>
      </Card>
    );
  }

  return <OrderAgreementForm mode="create" inquiry={inquiry} />;
}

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

        <Suspense fallback={<FormLoading />}>
          <NewOrderForm />
        </Suspense>
      </PageContainer>
    </RoleGuard>
  );
}
