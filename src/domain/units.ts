export type Unit = 'lb' | 'kg';

const KG_PER_LB = 0.45359237;

export const toKg = (value: number, unit: Unit): number => (unit === 'kg' ? value : value * KG_PER_LB);
export const fromKg = (kg: number, unit: Unit): number => (unit === 'kg' ? kg : kg / KG_PER_LB);

type Weighed = { weight: number | null; unit: Unit };

/** The weight to show. In the unit it was typed in, it is exactly what was typed. */
export const inUnit = ({ weight, unit }: Weighed, show: Unit): number | null =>
  weight === null || unit === show ? weight : Math.round(fromKg(toKg(weight, unit), show) * 10) / 10;

/** A weight to suggest in another unit, rounded to something you could load. */
export const suggestIn = (w: Weighed, unit: Unit): number | null => {
  if (w.weight === null || w.unit === unit) return w.weight;
  return Math.round(fromKg(toKg(w.weight, w.unit), unit) * 2) / 2;
};

/** Reads typed numbers. Gives null for an empty box, and undefined for anything that is not a sensible number. */
export const parseNumber = (text: string, max: number, decimals: number): number | null | undefined => {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^(\d+\.?\d*|\.\d*)$/.test(t)) return undefined;
  const [, after = ''] = t.split('.');
  if (after.length > decimals || (decimals === 0 && t.includes('.'))) return undefined;
  const n = Number(t === '.' ? 0 : t);
  return n <= max ? n : undefined;
};

export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${h ? `${h}:${pad(m)}` : m}:${pad(s % 60)}`;
};
