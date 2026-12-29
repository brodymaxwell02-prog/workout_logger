import type { Settings } from './settings';

/** The seven days of the week that holds `date`, each at midnight. */
export const weekOf = (date: Date, start: Settings['weekStart']): Date[] => {
  const back = (date.getDay() + (start === 'monday' ? 6 : 0)) % 7;
  return Array.from(
    { length: 7 },
    (_, i) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - back + i),
  );
};
