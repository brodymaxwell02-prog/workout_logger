import type { Settings } from './settings';

/** Midnight at the start of the day, `add` days later. Counts calendar days, so clock changes do not matter. */
export const midnight = (time: number, add = 0): number => {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + add).getTime();
};

/** A day as text, such as 2026-12-30, the same in every time zone. */
export const dayKey = (time: number): string => {
  const d = new Date(time);
  const pad = (n: number, size: number) => String(n).padStart(size, '0');
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
};
export const fromKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};
export const addDays = (key: string, n: number): string => dayKey(midnight(fromKey(key).getTime(), n));

/** The days of a month in whole weeks. The blanks before and after are null. */
export const monthOf = (year: number, month: number, start: Settings['weekStart']): (Date | null)[] => {
  const blanks = (new Date(year, month, 1).getDay() + (start === 'monday' ? 6 : 0)) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((blanks + days) / 7) * 7 }, (_, i) => {
    const day = i - blanks + 1;
    return day > 0 && day <= days ? new Date(year, month, day) : null;
  });
};
