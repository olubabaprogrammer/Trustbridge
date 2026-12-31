"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getPayment, simulatePayment } from "@/api/payments";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import {
  ActionLabel,
  Button,
  actionStyles,
  buttonStyles,
} from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { MoneyFigure } from "@/components/ui/MoneyFigure";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import type { PaymentRecord, PaymentEventStatus } from "@/types";

const paymentStatusLabels: Record<string, string> = {
  pending: "Pending",
  succeeded: "Succeeded",
  failed: "Failed",
};

export function CheckoutView() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [reloadToken, setReloadToken] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<{ variant: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;

    getPayment(params.id)
      .then((nextPayment) => {
        if (cancelled) {
          return;
        }

        setPayment(nextPayment);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setErrorMessage(
          error instanceof ApiError ? error.message : "Check your connection and try again.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [params.id, reloadToken]);

  async function handleSimulate(status: PaymentEventStatus) {
    if (!payment) {
      return;
    }

    setProcessing(true);
    setMessage(null);

    try {
      const { result } = await simulatePayment(payment.id, status);

      if (result === "failed") {
        setPayment({ ...payment, status: "failed" });
      }

      setMessage({
        variant: "success",
        text:
          status === "succeeded"
            ? "Payment succeeded. The order will move to in progress."
            : "Payment failed. The order stays awaiting funding.",
      });

      if (status === "succeeded") {
        router.push(`/orders/${payment.orderId}`);
      }
    } catch (error: unknown) {
      setMessage({
        variant: "error",
        text:
          error instanceof ApiError
            ? error.message
            : "Something went wrong. Please try again.",
      });
    } finally {
      setProcessing(false);
    }
  }

  if (loadState === "loading") {
    return <PageSkeleton label="Loading checkout…" />;
  }

  if (!payment) {
    return (
      <PageContainer width="narrow">
        <ErrorPanel
          title="Could not load this payment"
          headingLevel="h1"
          actions={
            <>
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setLoadState("loading");
                  setReloadToken((token) => token + 1);
                }}
              >
                Try again
              </Button>
              <Link
                href="/orders"
                className={buttonStyles({ variant: "ghost", size: "lg" })}
              >
                Back to orders
              </Link>
            </>
          }
        >
          {errorMessage}
        </ErrorPanel>
      </PageContainer>
    );
  }

  const paid = payment.status === "succeeded";

  return (
    <PageContainer width="narrow" className="space-y-10 lg:space-y-14">
      <PageHeader
        title="Simulated checkout"
        back={{
          href: `/orders/${payment.orderId}`,
          label: "Back to the order",
        }}
      >
        <p>
          This page only simulates a payment provider. No real money moves.
        </p>
      </PageHeader>

      <Card tone="open" className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <dl className="flex flex-col-reverse gap-2">
            <dt className="text-base text-ink-600">Amount to fund</dt>
            <dd className="text-5xl leading-none text-ink-900 lg:text-[64px]">
              <MoneyFigure
                amountKobo={payment.amountKobo}
                currency={payment.currency}
              />
            </dd>
          </dl>
          <Badge
            variant={
              paid
                ? "success"
                : payment.status === "failed"
                  ? "danger"
                  : "warning"
            }
          >
            {paymentStatusLabels[payment.status] ?? payment.status}
          </Badge>
        </div>

        {message ? <Alert variant={message.variant}>{message.text}</Alert> : null}

        {paid ? (
          <div className="space-y-5">
            <p className="text-base leading-6 text-ink-600">
              This payment already went through, so there is nothing left to do
              here.
            </p>
            <Link
              href={`/orders/${payment.orderId}`}
              className={buttonStyles({ size: "lg" })}
            >
              View order
            </Link>
          </div>
        ) : (
          <>
            <p className="text-pretty text-base leading-6 text-ink-600">
              Choose how the payment should end. Only the server decides when
              the order becomes funded.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={processing}
                onClick={() => handleSimulate("succeeded")}
                className={actionStyles()}
              >
                <ActionLabel>Simulate successful payment</ActionLabel>
              </button>
              <Button
                variant="outline"
                size="lg"
                disabled={processing}
                onClick={() => handleSimulate("failed")}
              >
                Simulate failed payment
              </Button>
            </div>
          </>
        )}
      </Card>
    </PageContainer>
  );
}
