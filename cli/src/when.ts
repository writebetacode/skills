// Days and moments, where the user is. A host gives its moments in UTC, and a day of theirs starts and ends elsewhere.

/** A number of a day or a moment, two digits wide. */
export const two = (part: number) => `${part}`.padStart(2, "0");

/** A day as the vault and the hosts write it, some days from a moment, by default now. */
export function localDay(offset = 0, from = new Date()): string {
  const day = new Date(from);
  day.setDate(day.getDate() + offset);
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}

/** The day a moment falls on; one that can't be read gives nothing. */
export function dayOf(at: string): string | undefined {
  const moment = new Date(at);
  return Number.isNaN(moment.getTime()) ? undefined : localDay(0, moment);
}
export const onDay = (at: string, day: string): boolean => dayOf(at) === day;

/** A moment's time, as HH:MM. */
export function timeOf(at: string): string {
  const moment = new Date(at);
  return `${two(moment.getHours())}:${two(moment.getMinutes())}`;
}

/** When a day starts. */
export const dayStart = (day: string): Date => new Date(`${day}T00:00:00`);
/** A day some days from another: from its noon, so one that's an hour short or long is still one day. */
export const dayFrom = (day: string, offset: number): string => localDay(offset, new Date(`${day}T12:00:00`));

/** Minutes from the start of a day until now; none once it's still to come. */
export const minutesSince = (day: string): number =>
  Math.max(0, Math.ceil((Date.now() - dayStart(day).getTime()) / 60_000));
