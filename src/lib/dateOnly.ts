export function getDateOnlyInTimeZone(
  now: string | Date,
  timeZone: string,
): string {
  const date = typeof now === "string" ? new Date(now) : now;

  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }

  const zone = normaliseTimeZone(timeZone);

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);

    const part = (type: string) =>
      parts.find((item) => item.type === type)?.value;

    const year = part("year");
    const month = part("month");
    const day = part("day");

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fall through to UTC.
  }

  return getDateOnlyInTimeZone(date, "UTC");
}

export function normaliseTimeZone(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    return "UTC";
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return "UTC";
  }
}

export function readTimeZone(value: unknown): string {
  if (typeof value !== "object" || value === null) {
    return "UTC";
  }

  return normaliseTimeZone((value as { timeZone?: unknown }).timeZone);
}

export function getUserTimeZone(): string {
  try {
    return normaliseTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return "UTC";
  }
}

export function formatDateOnly(dateText: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);

  if (!match) {
    return dateText;
  }

  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
  );

  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
