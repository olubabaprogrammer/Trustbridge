import { createHmac, timingSafeEqual } from "node:crypto";
import { processPaymentEvent } from "@/server/paymentEvents";
import { demoStore } from "@/server/store";
import type { PaymentEvent } from "@/types";

export const PAYMENT_EVENT_MAX_AGE_MS = 5 * 60 * 1000;

const DEV_FALLBACK_SECRET =
  "trustbridge-development-only-payment-webhook-secret";

let warnedAboutFallback = false;

export function getPaymentWebhookSecret(): string {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();

  if (secret) {
    return secret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "PAYMENT_WEBHOOK_SECRET is required in production. Set it in the environment before starting the app.",
    );
  }

  if (!warnedAboutFallback) {
    console.warn(
      "[payments] PAYMENT_WEBHOOK_SECRET is not set. Using the development-only fallback secret. Set it in .env.local for realistic signing.",
    );
    warnedAboutFallback = true;
  }

  return DEV_FALLBACK_SECRET;
}

export function assertPaymentWebhookConfig(): void {
  getPaymentWebhookSecret();
}

export function signPaymentEvent(
  rawBody: string,
  secret: string = getPaymentWebhookSecret(),
): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function verifyPaymentEventSignature(
  rawBody: string,
  signature: string,
  secret: string = getPaymentWebhookSecret(),
): boolean {
  const expected = Buffer.from(signPaymentEvent(rawBody, secret), "utf8");
  const received = Buffer.from(signature, "utf8");

  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

export function isPaymentEventFresh(
  timestamp: string,
  now: number = Date.now(),
): boolean {
  const eventTime = Date.parse(timestamp);

  return Number.isFinite(eventTime) && now - eventTime <= PAYMENT_EVENT_MAX_AGE_MS;
}

export type PaymentEventHandlerResult = {
  status: number;
  body: unknown;
};

const statusByErrorCode: Record<string, number> = {
  PAYMENT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  PAYMENT_AMOUNT_MISMATCH: 400,
  PAYMENT_CURRENCY_MISMATCH: 400,
  INVALID_TRANSITION: 409,
  NOT_ALLOWED_FOR_ROLE: 403,
  ACTOR_NOT_PARTY: 403,
  GUARD_FAILED: 409,
};

function invalidRequest(error: string): PaymentEventHandlerResult {
  return {
    status: 400,
    body: { error, code: "INVALID_REQUEST" },
  };
}

export async function handlePaymentEvent({
  rawBody,
  signature,
  now = Date.now(),
}: {
  rawBody: string;
  signature: string | null;
  now?: number;
}): Promise<PaymentEventHandlerResult> {
  if (!signature || !verifyPaymentEventSignature(rawBody, signature)) {
    return {
      status: 401,
      body: { error: "Invalid payment signature.", code: "INVALID_SIGNATURE" },
    };
  }

  let payload: unknown;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return invalidRequest("Invalid JSON body.");
  }

  if (typeof payload !== "object" || payload === null) {
    return invalidRequest("Invalid payment event.");
  }

  const record = payload as Record<string, unknown>;

  if (
    typeof record.eventId !== "string" ||
    typeof record.paymentReference !== "string" ||
    (record.type !== "funding.succeeded" &&
      record.type !== "funding.failed") ||
    typeof record.amountKobo !== "number" ||
    typeof record.currency !== "string" ||
    typeof record.timestamp !== "string"
  ) {
    return invalidRequest("Invalid payment event.");
  }

  if (!Number.isFinite(Date.parse(record.timestamp))) {
    return invalidRequest("Invalid payment event timestamp.");
  }

  if (!isPaymentEventFresh(record.timestamp, now)) {
    return {
      status: 400,
      body: { error: "Payment event is too old.", code: "STALE_EVENT" },
    };
  }

  const event: PaymentEvent = {
    eventId: record.eventId,
    paymentReference: record.paymentReference,
    type: record.type,
    amountKobo: record.amountKobo,
    currency: record.currency as PaymentEvent["currency"],
    timestamp: record.timestamp,
  };

  const payment = demoStore.getPaymentByReference(event.paymentReference);
  const outcome = processPaymentEvent({
    event,
    payment,
    order: payment ? demoStore.getOrder(payment.orderId) : null,
  });

  if (!outcome.ok) {
    return {
      status: statusByErrorCode[outcome.code] ?? 400,
      body: { error: outcome.message, code: outcome.code },
    };
  }

  if (outcome.result === "duplicate") {
    return {
      status: 200,
      body: { processed: false, result: "duplicate" },
    };
  }

  if (payment) {
    payment.eventId = event.eventId;
    payment.status =
      event.type === "funding.succeeded" ? "succeeded" : "failed";
    demoStore.updatePayment(payment);
  }

  if (outcome.result === "failed") {
    return {
      status: 200,
      body: { processed: true, result: "failed", order: outcome.order },
    };
  }

  demoStore.updateOrder(outcome.order);

  return {
    status: 200,
    body: { processed: true, result: "funded", order: outcome.order },
  };
}
