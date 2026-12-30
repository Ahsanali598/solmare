/** Dates travel as "YYYY-MM-DD" text. They are calendar days, so time zones must not shift them. */
export const toIso = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

export const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (iso: string, days: number) => {
  const d = fromIso(iso);
  return toIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};

export const today = () => toIso(new Date());

/** Rounding absorbs the hour that daylight saving adds or removes. */
export const nightsBetween = (start: string, end: string) =>
  Math.round((fromIso(end).getTime() - fromIso(start).getTime()) / 86_400_000);

/** The last day is a departure day, so one stay may start on the day another ends. */
export const staysOverlap = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  a.start < b.end && b.start < a.end;

const format = (options: Intl.DateTimeFormatOptions) => (iso: string) => fromIso(iso).toLocaleDateString('en-GB', options);
export const shortDate = format({ day: 'numeric', month: 'short' });
export const fullDate = format({ day: 'numeric', month: 'short', year: 'numeric' });
export const weekdayDate = format({ weekday: 'short', day: 'numeric', month: 'short' });

export const dateRange = (start: string, end: string) =>
  `${start.slice(0, 4) === end.slice(0, 4) ? shortDate(start) : fullDate(start)} – ${fullDate(end)}`;

export const moment = (timestamp: string) =>
  new Date(timestamp).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
