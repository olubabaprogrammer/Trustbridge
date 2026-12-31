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
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import { OpenRowsSkeleton } from "@/components/ui/Skeleton";
import type { Inquiry } from "@/types";

function FormLoading() {
  return <OpenRowsSkeleton label="Loading form…" rows={4} />;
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
      <ErrorPanel
        title="Could not load the inquiry"
        actions={
          <>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setFailed(false);
                setReloadToken((token) => token + 1);
              }}
            >
              Try again
            </Button>
            <Link
              href="/inquiries"
              className={buttonStyles({ variant: "ghost", size: "lg" })}
            >
              Back to inquiries
            </Link>
          </>
        }
      >
        Try again, or go back and open the inquiry from your list.
      </ErrorPanel>
    );
  }

  if (!inquiry) {
    return <FormLoading />;
  }

  if (inquiry.orderId) {
    return (
      <Card tone="inner" className="space-y-4">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
          This inquiry already has an order
        </h2>
        <Link
          href={`/orders/${inquiry.orderId}`}
          className={buttonStyles({ size: "lg" })}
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
      <PageContainer className="space-y-10">
        <PageHeader title="New order agreement">
          <p>
            Set out the work, price and milestones. Nothing is sent until you
            send the agreement from the order page.
          </p>
        </PageHeader>

        <Suspense fallback={<FormLoading />}>
          <NewOrderForm />
        </Suspense>
      </PageContainer>
    </RoleGuard>
  );
}
