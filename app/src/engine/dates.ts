// Small date helpers. Dates in our data are 'YYYY-MM-DD' strings in local time
// (toISOString would use UTC, which in India can be a day off before 5:30 am).

/** A date as YYYY-MM-DD in local time. */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Parses YYYY-MM-DD as a local date at midnight. */
export function parseIsoDate(text: string): Date {
  const [y, m, d] = text.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Whole days from `from` until the YYYY-MM-DD date `to` (negative if `to` is earlier). */
export function daysBetween(from: Date, to: string): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  return Math.round((parseIsoDate(to).getTime() - start.getTime()) / 86_400_000)
}
