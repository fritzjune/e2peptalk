/** Returns the age in whole years, or null when the input is not a real past date. */
export function ageFrom(year: number, month: number, day: number, today = new Date()): number | null {
  if (![year, month, day].every(Number.isInteger) || year < 1900) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  // Compare calendar days in Philippine time (UTC+8).
  const now = new Date(today.getTime() + 8 * 3600_000);
  const [y, m, d] = [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()];
  if (year > y || (year === y && (month > m || (month === m && day > d)))) return null;
  return y - year - (m < month || (m === month && d < day) ? 1 : 0);
}
