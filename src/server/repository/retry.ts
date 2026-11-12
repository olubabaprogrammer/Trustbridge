import { BusyError } from "./errors";

export const SQLITE_BUSY_RETRY_DELAYS_MS = [10, 25, 50, 100] as const;
export const SQLITE_BUSY_MAX_ATTEMPTS = 5;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isSqliteBusy(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as {
    code?: unknown;
    message?: unknown;
    cause?: unknown;
  };
  const code = typeof candidate.code === "string" ? candidate.code : "";
  const message =
    typeof candidate.message === "string" ? candidate.message : "";

  if (code === "SQLITE_BUSY" || code === "SQLITE_BUSY_SNAPSHOT") {
    return true;
  }

  if (/\bSQLITE_BUSY\b|database (?:table )?is locked/i.test(message)) {
    return true;
  }

  return candidate.cause !== error && isSqliteBusy(candidate.cause);
}

export async function withSqliteBusyRetry<T>(
  work: () => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < SQLITE_BUSY_MAX_ATTEMPTS; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      if (!isSqliteBusy(error)) {
        throw error;
      }

      if (attempt === SQLITE_BUSY_MAX_ATTEMPTS - 1) {
        throw new BusyError("transaction");
      }

      await sleep(SQLITE_BUSY_RETRY_DELAYS_MS[attempt] ?? 250);
    }
  }

  throw new BusyError("transaction");
}
