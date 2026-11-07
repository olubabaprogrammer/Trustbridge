"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getPayment, submitPaymentEvent } from "@/api/payments";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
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
          error instanceof Error ? error.message : "Something went wrong.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  async function handleSimulate(status: PaymentEventStatus) {
    if (!payment) {
      return;
    }

    setProcessing(true);
    setMessage(null);

    try {
      await submitPaymentEvent({
        eventId: `evt_${payment.id}_${Date.now()}`,
        paymentReference: payment.reference,
        status,
        amountKobo: payment.amountKobo,
      });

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

  return (
    <PageContainer width="narrow" className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
          Simulated checkout
        </h1>
        <p className="text-sm leading-6 text-ink-700">
          This page only simulates a payment provider. No real money moves.
        </p>
      </div>

      {loadState === "loading" ? (
        <Card className="text-sm text-ink-700" role="status">
          Loading checkout…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card className="space-y-3 border-danger-600/30">
          <Alert variant="error">{errorMessage ?? "Could not load this payment."}</Alert>
        </Card>
      ) : null}

      {payment ? (
        <>
          <Alert variant="warning">SIMULATED payment, no real money</Alert>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink-900">Payment</h2>
              <Badge variant={payment.status === "failed" ? "danger" : "warning"}>
                {paymentStatusLabels[payment.status] ?? payment.status}
              </Badge>
            </div>
            <dl className="grid gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-500">Amount</dt>
                <dd className="mt-0.5 text-sm font-medium text-ink-900">
                  {new Intl.NumberFormat("en-NG", {
                    style: "currency",
                    currency: payment.currency,
                    maximumFractionDigits: 0,
                  }).format(payment.amountKobo / 100)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Status</dt>
                <dd className="mt-0.5 text-sm font-medium text-ink-900">
                  {paymentStatusLabels[payment.status] ?? payment.status}
                </dd>
              </div>
            </dl>
            <p className="text-xs leading-5 text-ink-500">
              The buyer can simulate a successful or failed payment. Only the server
              decides when the order becomes funded.
            </p>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              disabled={processing}
              onClick={() => handleSimulate("succeeded")}
            >
              Simulate successful payment
            </Button>
            <Button
              variant="danger"
              disabled={processing}
              onClick={() => handleSimulate("failed")}
            >
              Simulate failed payment
            </Button>
          </div>

          {message ? <Alert variant={message.variant}>{message.text}</Alert> : null}
        </>
      ) : null}
    </PageContainer>
  );
}
