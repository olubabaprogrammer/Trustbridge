import { createHmac, timingSafeEqual } from "node:crypto";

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
