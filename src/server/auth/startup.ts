import { cleanupExpiredSessions } from "@/server/auth/sessions";
import { demoStore } from "@/server/store";

export async function cleanupExpiredSessionsOnStartup(): Promise<void> {
  try {
    await cleanupExpiredSessions(demoStore);
  } catch (error) {
    console.warn(
      "[auth] Could not clean up expired sessions on startup.",
      error instanceof Error ? error.message : error,
    );
  }
}
