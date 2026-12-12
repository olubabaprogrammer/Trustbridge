import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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
    <Card tone="dark" className="space-y-3 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink-900">Payment</h2>
        <Badge
          variant={
            orderPayment
              ? orderPayment.status === "failed"
                ? "danger"
                : "warning"
              : paymentStatus.variant
          }
        >
          {orderPayment
            ? paymentStatusLabels[orderPayment.status] ?? orderPayment.status
            : paymentStatus.label}
        </Badge>
      </div>
      <p className="text-sm leading-6 text-ink-600">
        {orderPayment
          ? `Payment status: ${paymentStatusLabels[orderPayment.status] ?? orderPayment.status}.`
          : paymentStatus.detail}
      </p>
      {paymentsError ? (
        <div
          className="space-y-2 rounded-xl border border-danger-600/30 bg-danger-50 px-3 py-2"
          role="alert"
        >
          <p className="text-xs font-medium text-danger-700">
            {paymentsError}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={onPaymentsRetry}
          >
            Try again
          </Button>
        </div>
      ) : null}
      {fundError ? <Alert variant="error">{fundError}</Alert> : null}
      {canFund ? (
        <Button
          variant="primary"
          size="sm"
          showArrow
          arrowBg="white"
          onClick={onFund}
          disabled={fundSubmitting}
        >
          {fundSubmitting ? "Creating checkout…" : "Fund order"}
        </Button>
      ) : null}
      <p className="rounded-xl border border-warning-600/30 bg-warning-50 px-3 py-2 text-xs font-medium text-warning-700">
        Simulated payment, no real money.
      </p>
    </Card>
  );
}
