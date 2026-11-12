export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") {
    return;
  }

  if (process.env.NEXT_PHASE === "phase-production-build") {
    return;
  }

  const { assertPaymentWebhookConfigOrExit } = await import(
    "@/server/payments/ensureConfig"
  );
  assertPaymentWebhookConfigOrExit();

  const { cleanupExpiredSessionsOnStartup } = await import(
    "@/server/auth/startup"
  );
  await cleanupExpiredSessionsOnStartup();

  const { ensureAdminOnStartup } = await import("@/server/auth/admin");
  await ensureAdminOnStartup();

  const { assertSecurityConfigOrExit } = await import(
    "@/server/auth/security"
  );
  assertSecurityConfigOrExit();
}
