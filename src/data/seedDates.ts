import { FIXTURE_SEED_NOW } from "./seedShift";

export function fixtureMonthsAgo(months: number, hourUtc = 10): string {
  const anchor = new Date(FIXTURE_SEED_NOW);
  const day = anchor.getUTCDate();
  const target = new Date(
    Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - months, 1),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();

  return new Date(
    Date.UTC(
      target.getUTCFullYear(),
      target.getUTCMonth(),
      Math.min(day, lastDay),
      hourUtc,
    ),
  ).toISOString();
}

export function fixtureDaysFrom(
  iso: string,
  days: number,
  hourUtc = 10,
): string {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);

  return date.toISOString();
}

export function dateOnlyOf(iso: string): string {
  return iso.slice(0, 10);
}

export function endOfDayIso(dateOnly: string): string {
  return `${dateOnly}T23:59:59.999Z`;
}
