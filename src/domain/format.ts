import type { Best, BestKind, WholeBest } from './bests';
import { midnight } from './days';
import { clock, fromKg, inUnit, type Unit } from './units';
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

export const dayText = (time: number, now: number): string => {
  const days = Math.round((midnight(now) - midnight(time)) / 864e5);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return new Date(time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
};

/** The same day in the middle of a sentence. */
export const onDay = (time: number, now: number): string => dayText(time, now).replace(/^(Today|Yesterday)$/, (t) => t.toLowerCase());

export const namesOf = (w: Pick<Workout, 'exercises'>): string => w.exercises.map((x) => x.name).join(', ');

/** What each kind of record is called. */
export const BEST: Record<BestKind | WholeBest['kind'], string> = {
  weight: 'Heaviest weight',
  e1rm: 'Best estimated one-rep max',
  reps: 'Most reps',
  time: 'Longest hold',
  volume: 'Most weight in one workout',
  longest: 'Longest workout',
  total: 'Most weight lifted in a workout',
};

/** Kilograms in the person's unit, to one decimal at most. */
export const weightText = (kg: number, unit: Unit): string => {
  const n = fromKg(kg, unit);
  return `${(n >= 1000 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('en-US')} ${unit}`;
};

/** Minutes, such as 2 hr 5 min. */
export const timeText = (minutes: number): string =>
  [minutes >= 60 ? `${Math.floor(minutes / 60)} hr` : '', minutes % 60 || minutes < 60 ? `${minutes % 60} min` : ''].filter(Boolean).join(' ');

/** A record in a few words, such as 140 lb x 5. */
export const bestText = (b: Best | WholeBest, unit: Unit): string => {
  if (b.kind === 'longest') return timeText(b.value);
  if (b.kind === 'time') return b.value < 60 ? `${b.value} sec` : clock(b.value);
  if (b.kind === 'reps') return `${plural(b.value, 'rep')}${b.set?.weight ? ` at ${inUnit(b.set, unit)} ${unit}` : ''}`;
  if (b.kind === 'weight' && b.set) return setText(b.set, unit, false, true);
  return weightText(b.value, unit);
};
