import { assertPaymentWebhookConfig } from "@/server/payments/config";

export function register() {
  if (process.env.NEXT_RUNTIME === "edge") {
    return;
  }

  if (process.env.NEXT_PHASE === "phase-production-build") {
    return;
  }

  try {
    assertPaymentWebhookConfig();
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Invalid payment configuration.",
    );
    process.exit(1);
  }
}
