import { fromKg, inUnit, type Unit } from './units';
import type { Workout, WSet } from './workout';

export const plural = (n: number, word: string): string => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** A set in a few characters, such as 135 x 8, 12 reps or 45 sec. */
export const setText = (s: Pick<WSet, 'weight' | 'unit' | 'reps'>, unit: Unit, hold: boolean, sayUnit = false): string => {
  const weight = inUnit(s, unit);
  const count = s.reps ?? 0;
  if (!weight) return hold ? `${count} sec` : plural(count, 'rep');
  return `${weight}${sayUnit ? ` ${unit}` : ''} x ${count}${hold ? ' sec' : ''}`;
};

export const lifted = (kg: number, unit: Unit): string => Math.round(fromKg(kg, unit)).toLocaleString('en-US');

const midnight = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
export const dayText = (time: number, now: number): string => {
  const days = Math.round((midnight(now) - midnight(time)) / 864e5);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return new Date(time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
};

export const namesOf = (w: Pick<Workout, 'exercises'>): string => w.exercises.map((x) => x.name).join(', ');
