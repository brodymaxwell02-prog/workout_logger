export type Settings = {
  units: 'lb' | 'kg';
  look: 'dark' | 'light';
  restSeconds: number;
  weekStart: 'monday' | 'sunday';
  /** The split Home suggests the next routine from. */
  split: string;
};

export const REST = { min: 15, max: 600, step: 15 };

export const DEFAULTS: Settings = { units: 'lb', look: 'dark', restSeconds: 90, weekStart: 'monday', split: 'Push / Pull / Legs' };

const oneOf = <T>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** Turns whatever was saved into usable settings, replacing only the values that are missing or wrong. */
export const readSettings = (raw: unknown): Settings => {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const rest = r.restSeconds;
  return {
    units: oneOf(r.units, ['lb', 'kg'], DEFAULTS.units),
    look: oneOf(r.look, ['dark', 'light'], DEFAULTS.look),
    restSeconds:
      typeof rest === 'number' && Number.isFinite(rest)
        ? Math.min(REST.max, Math.max(REST.min, Math.round(rest)))
        : DEFAULTS.restSeconds,
    weekStart: oneOf(r.weekStart, ['monday', 'sunday'], DEFAULTS.weekStart),
    split: typeof r.split === 'string' && r.split.trim() && r.split.length <= 60 ? r.split : DEFAULTS.split,
  };
};
