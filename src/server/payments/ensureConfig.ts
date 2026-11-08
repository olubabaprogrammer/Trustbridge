import { assertPaymentWebhookConfig } from "./config";

export function assertPaymentWebhookConfigOrExit(): void {
  try {
    assertPaymentWebhookConfig();
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Invalid payment configuration.",
    );
    process.exit(1);
  }
}
