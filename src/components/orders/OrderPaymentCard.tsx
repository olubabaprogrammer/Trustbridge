import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { ActionLabel, Button, actionStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import type { Order, PaymentRecord } from "@/types";
import {
  paymentStatuses,
  paymentStatusLabels,
} from "@/components/orders/orderDetailHelpers";

export function OrderPaymentCard({
  order,
  orderPayment,
  paymentsError,
  fundError,
  canFund,
  fundSubmitting,
  onPaymentsRetry,
  onFund,
}: {
  order: Order;
  orderPayment: PaymentRecord | null;
  paymentsError: string | null;
  fundError: string | null;
  canFund: boolean;
  fundSubmitting: boolean;
  onPaymentsRetry: () => void;
  onFund: () => void;
}) {
  const paymentStatus = paymentStatuses[order.status];

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">Payment</h2>
        <Badge
          variant={
            orderPayment
              ? orderPayment.status === "failed"
                ? "danger"
                : orderPayment.status === "succeeded"
                  ? "success"
                  : "warning"
              : paymentStatus.variant
          }
        >
          {orderPayment
            ? paymentStatusLabels[orderPayment.status] ?? orderPayment.status
            : paymentStatus.label}
        </Badge>
      </div>
      <p className="text-base leading-6 text-ink-600">
        {paymentStatus.detail}
      </p>
      {paymentsError ? (
        <ErrorPanel
          title={paymentsError}
          headingLevel="p"
          actions={
            <Button variant="outline" size="lg" onClick={onPaymentsRetry}>
              Try again
            </Button>
          }
        />
      ) : null}
      {fundError ? <Alert variant="error">{fundError}</Alert> : null}
      {canFund ? (
        <button
          type="button"
          onClick={onFund}
          disabled={fundSubmitting}
          className={actionStyles("w-full")}
        >
          <ActionLabel>
            {fundSubmitting ? "Creating checkout…" : "Fund order"}
          </ActionLabel>
        </button>
      ) : null}
      <p className="text-sm leading-6 text-ink-600">
        Simulated payment, no real money.
      </p>
    </Card>
  );
}
