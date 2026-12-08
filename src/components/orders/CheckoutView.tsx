"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getPayment, simulatePayment } from "@/api/payments";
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
      await simulatePayment(payment.id, status);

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
    <PageContainer width="narrow" className="space-y-6 py-10 sm:py-16">
      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.25em] text-white/50">
          Escrow Funding
        </p>
        <h1 className="font-bubbledot text-3xl tracking-tight text-white sm:text-4xl">
          Simulated checkout
        </h1>
        <p className="text-sm leading-6 text-white/60">
          This page only simulates a payment provider. No real money moves.
        </p>
      </div>

      {loadState === "loading" ? (
        <Card tone="dark" className="p-6 text-sm text-white/60" role="status">
          Loading checkout…
        </Card>
      ) : null}

      {loadState === "error" ? (
        <Card tone="dark" className="space-y-3 border-red-500/30 p-6">
          <Alert variant="error">{errorMessage ?? "Could not load this payment."}</Alert>
        </Card>
      ) : null}

      {payment ? (
        <>
          <Alert variant="warning">SIMULATED payment, no real money</Alert>
          <Card tone="inner" className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-black">Payment</h2>
              <Badge variant={payment.status === "failed" ? "danger" : "warning"}>
                {paymentStatusLabels[payment.status] ?? payment.status}
              </Badge>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-black/10 bg-white/60 p-3">
                <dt className="text-[11px] uppercase tracking-wider text-black/50">Amount</dt>
                <dd className="mt-1 font-bubbledot text-2xl text-black">
                  {new Intl.NumberFormat("en-NG", {
                    style: "currency",
                    currency: payment.currency,
                    maximumFractionDigits: 0,
                  }).format(payment.amountKobo / 100)}
                </dd>
              </div>
              <div className="rounded-xl border border-black/10 bg-white/60 p-3">
                <dt className="text-[11px] uppercase tracking-wider text-black/50">Status</dt>
                <dd className="mt-1 text-sm font-semibold text-black">
                  {paymentStatusLabels[payment.status] ?? payment.status}
                </dd>
              </div>
            </dl>
            <p className="text-xs leading-5 text-black/60">
              The buyer can simulate a successful or failed payment. Only the server
              decides when the order becomes funded.
            </p>
          </Card>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              showArrow
              arrowBg="white"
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
