/** Star counts recorded once a day, and how fast they grew lately. No I/O here. */

/** Days a new star counts for. Its weight falls by 1/7 each day, down to nothing. */
export const WINDOW_DAYS = 7;

const DAY_MS = 86_400_000;

/** One day's record: a repository's GraphQL node ID, which outlives a rename, and its stars. */
export type StarRecord = Readonly<Record<string, number>>;

/** Records by UTC date, as YYYY-MM-DD. */
export type StarHistory = ReadonlyMap<string, StarRecord>;

/** A repository, as far as its stars go. RepoNode in plugins.ts is one. */
export interface Starred {
  id: string;
  stargazerCount: number;
  createdAt: string;
}

export function utcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysBefore(day: string, n: number): string {
  return utcDate(new Date(Date.parse(day) - n * DAY_MS));
}

/** The dates the score looks at, today first. */
export function windowDates(today: string): string[] {
  return Array.from({ length: WINDOW_DAYS }, (_, k) => daysBefore(today, k));
}

/** Reads a record, throwing on anything but an object of star counts. */
export function parseRecord(text: string): StarRecord {
  const value: unknown = JSON.parse(text);
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("not a star record");
  for (const [id, stars] of Object.entries(value)) {
    if (!Number.isInteger(stars) || stars < 0) throw new Error(`not a star count for ${id}: ${stars}`);
  }
  return value as StarRecord;
}

export function formatRecord(record: StarRecord): string {
  const sorted = Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1));
  return `${JSON.stringify(Object.fromEntries(sorted), null, 2)}\n`;
}

/**
 * The day's record with the repositories it lacks added. Counts already there
 * stay, so each is the first one seen that day.
 */
export function addMissing(record: StarRecord, repos: readonly Starred[]): StarRecord {
  return { ...Object.fromEntries(repos.map((r) => [r.id, r.stargazerCount])), ...record };
}

/**
 * The stars gained over the window, newer ones counting for more: the mean of
 * the differences between now and each day's record. A repository created on a
 * day or after it had none then. A day without a record takes the next one that
 * exists, and with none at all, nothing is known to have been gained.
 */
export function recentStars(repo: Starred, history: StarHistory, today: string): number {
  const created = utcDate(new Date(repo.createdAt));
  let next = repo.stargazerCount;
  let sum = 0;
  for (const day of windowDates(today)) {
    next = history.get(day)?.[repo.id] ?? next;
    sum += repo.stargazerCount - (created >= day ? 0 : next);
  }
  return Math.max(0, Math.round((sum / WINDOW_DAYS) * 100) / 100);
}

/** Whether the newest record is two days old or more, so that recording seems to have stopped. */
export function isStale(history: StarHistory, today: string): boolean {
  return !history.has(today) && !history.has(daysBefore(today, 1));
}
