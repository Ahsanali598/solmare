import type { VillaWeek } from '../../api/types';

export const greeting = (now: Date) => {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
};

export const longDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

export const occupancyTonight = (week: VillaWeek[]) => percent(week.filter((v) => v.booked[0]).length, week.length);

export const occupancyThisWeek = (week: VillaWeek[]) => {
  const nights = week.flatMap((v) => v.booked);
  return percent(nights.filter(Boolean).length, nights.length);
};
