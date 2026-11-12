import { afterEach, describe, expect, it, vi } from "vitest";

import { UniqueConflictError, ConstraintViolationError, BusyError } from "../errors";
import {
  isSqliteBusy,
  SQLITE_BUSY_MAX_ATTEMPTS,
  withSqliteBusyRetry,
} from "../retry";

function busyError(): Error {
  return Object.assign(new Error("database is locked"), {
    code: "SQLITE_BUSY",
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("SQLITE_BUSY retry", () => {
  it("retries with backoff and succeeds before the attempt limit", async () => {
    vi.useFakeTimers();
    const work = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(busyError())
      .mockRejectedValueOnce(busyError())
      .mockResolvedValue("saved");

    const result = withSqliteBusyRetry(work);

    await vi.runAllTimersAsync();

    await expect(result).resolves.toBe("saved");
    expect(work).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops after five attempts and returns a busy error", async () => {
    vi.useFakeTimers();
    const work = vi.fn<() => Promise<never>>().mockRejectedValue(busyError());

    const result = withSqliteBusyRetry(work);
    const assertion = expect(result).rejects.toBeInstanceOf(BusyError);

    await vi.runAllTimersAsync();
    await assertion;

    expect(work).toHaveBeenCalledTimes(SQLITE_BUSY_MAX_ATTEMPTS);
  });

  it("does not retry unique conflicts", async () => {
    const conflict = new UniqueConflictError("order", "id", "ord_1");
    const work = vi.fn<() => Promise<never>>().mockRejectedValue(conflict);

    await expect(withSqliteBusyRetry(work)).rejects.toBe(conflict);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("does not retry constraint violations", async () => {
    const violation = new ConstraintViolationError("order", "bad status");
    const work = vi.fn<() => Promise<never>>().mockRejectedValue(violation);

    await expect(withSqliteBusyRetry(work)).rejects.toBe(violation);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("recognises nested SQLITE_BUSY causes", () => {
    expect(
      isSqliteBusy(new Error("write failed", { cause: busyError() })),
    ).toBe(true);
    expect(isSqliteBusy(new Error("validation failed"))).toBe(false);
  });
});
