import common from '../../assets/data/foods.json';

/** Calories, then grams of protein, carbs and fat. */
export type Macros = [calories: number, protein: number, carbs: number, fat: number];

/** An amount of a food. It holds its own nutrition, so a later change to the food list never changes past days. */
export type Food = {
  id: string;
  name: string;
  /** Nutrition in 100 grams. */
  per: Macros;
  /** Ways to measure it, and the grams in one of each. */
  units: [label: string, grams: number][];
  /** Which of the units is used. */
  unit: number;
  amount: number;
};

/** A food the person made from its label. The label is kept, so it can be corrected later. */
export type OwnFood = {
  id: string;
  name: string;
  label: Macros;
  /** What one serving weighs in grams, if the label says. */
  serving: number | null;
};

export const FOOD_LIMITS = { amount: 9999, label: 5000, name: 80 };

/** As built by tools/foods. Unit -1 is grams and -2 is ounces. */
export type Row = [name: string, calories: number, protein: number, carbs: number, fat: number, units: [string, number][], amount: number, unit: number, also: string];
/** Everyday foods with plain names, shown first. The rest of the list loads when it is needed. */
export const COMMON = common as unknown as Row[];

const WEIGHT: Food['units'] = [['g', 1], ['oz', 28.35]];

export const asFood = (x: Row | Food): Food => {
  if (!Array.isArray(x)) return x;
  const [name, cal, protein, carbs, fat, units, amount, unit] = x;
  return { id: name, name, per: [cal, protein, carbs, fat], units: [...units, ...WEIGHT], unit: unit < 0 ? units.length - 1 - unit : unit, amount };
};

export const fromLabel = ({ id, name, label, serving }: OwnFood): Food => {
  const grams = serving ?? 100;
  return { id, name, per: label.map((v) => (v * 100) / grams) as Macros, units: [['serving', grams], ...(serving ? WEIGHT : [])], unit: 0, amount: 1 };
};

export type LabelForm = { name: string; protein: number | null; carbs: number | null; fat: number | null; calories: number | null; serving: number | null };

/** What was copied from a label, or what is wrong with it. */
export const readLabel = ({ name, protein, carbs, fat, calories, serving }: LabelForm, taken: string[]): { label: Macros } | { problem: string } => {
  const typed = name.trim().toLowerCase();
  if (!typed) return { problem: 'Give the food a name.' };
  if (taken.some((n) => n.toLowerCase() === typed)) return { problem: 'You already have a food with that name.' };
  if ([protein, carbs, fat, calories].every((v) => v === null)) return { problem: 'Fill in at least one number from the label.' };
  if (serving !== null && serving < 1) return { problem: 'One serving has to weigh at least 1 gram. Leave it empty if you do not know.' };
  const [p, c, f] = [protein ?? 0, carbs ?? 0, fat ?? 0];
  return { label: [calories ?? Math.round(p * 4 + c * 4 + f * 9), p, c, f] };
};

const gramsOf = (f: Food) => f.amount * f.units[f.unit]![1];
export const macros = (f: Food): Macros => f.per.map((v) => (v * gramsOf(f)) / 100) as Macros;
export const total = (foods: Food[]): Macros =>
  foods.reduce<Macros>((sum, f) => macros(f).map((v, i) => v + sum[i]!) as Macros, [0, 0, 0, 0]);

const isGrams = (f: Food) => f.units[f.unit]![0] === 'g';

/** The same food in another unit, keeping how much it is as closely as makes sense. */
export const switchUnit = (f: Food, unit: number): Food => {
  const grams = gramsOf(f);
  const next = { ...f, unit };
  const one = f.units[unit]![1];
  return { ...next, amount: Math.min(FOOD_LIMITS.amount, isGrams(next) ? Math.max(1, Math.round(grams)) : Math.max(0.25, Math.round((grams / one) * 4) / 4)) };
};

export const stepAmount = (f: Food, sign: 1 | -1): Food => {
  const label = f.units[f.unit]![0];
  // Whole steps for whole amounts. Going below one, or from a part, it moves by quarters.
  const by = label === 'g' ? 10 : label === 'oz' || (f.amount % 1 === 0 && f.amount >= 1 && !(f.amount === 1 && sign < 0)) ? 1 : 0.25;
  const amount = Number((f.amount + sign * by).toFixed(2));
  return { ...f, amount: Math.min(FOOD_LIMITS.amount, Math.max(label === 'g' ? 1 : 0.25, amount)) };
};

const many = (label: string): string => {
  if (/^(large|medium|small|extra large|oz|g|tbsp|tsp|fl oz|lb)$/.test(label)) return label;
  // Only the measure itself: "cup, chopped" becomes "cups, chopped".
  return label.replace(/^[^,]+/, (w) => (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(ch|sh|s|x)$/.test(w) ? `${w}es` : `${w}s`));
};
export const amountText = (f: Food): string => {
  const label = f.units[f.unit]![0];
  return `${Number(f.amount.toFixed(2)).toLocaleString('en-US')} ${f.amount > 1 ? many(label) : label}`;
};

/** A name for a short message: "Chicken Breast, Cooked" becomes "Chicken Breast". */
export const shortName = (name: string): string => {
  const first = name.split(',')[0]!;
  return first.length > 24 ? `${first.slice(0, 22).trimEnd()}...` : first;
};

const plain = (t: string) => ` ${t.toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim()}`;
export type Index = { row: Row; name: string; words: string }[];
export const makeIndex = (rows: Row[]): Index => rows.map((row) => ({ row, name: plain(row[0]), words: plain(`${row[0]} ${row[8]}`) }));
const COMMON_INDEX = makeIndex(COMMON);

const wordsOf = (text: string) => plain(text).split(' ').filter(Boolean).map((w) => (w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w));
const hits = (all: string, words: string[]) => words.every((w) => all.includes(` ${w}`));
export const matches = (name: string, text: string): boolean => hits(plain(name), wordsOf(text));

/** Foods that match, the person's own first, then everyday foods, then the rest. */
export const searchFoods = (text: string, { own, rest }: { own: Food[]; rest: Index | null }): (Row | Food)[] => {
  const typed = plain(text);
  const words = wordsOf(text);
  if (!words.length) return [...own, ...COMMON];
  const rank = (name: string) => (name === typed || name === ` ${words.join(' ')}` ? 0 : name.startsWith(typed) ? 1 : name.startsWith(` ${words.join(' ')}`) ? 2 : name.startsWith(` ${words[0]}`) ? 3 : 4);
  // Sorting keeps the order within a rank, and the list has short, plain names first.
  const best = (index: Index) => index.filter((x) => hits(x.words, words)).map((x) => [rank(x.name), x.row] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return [...own.filter((f) => hits(plain(f.name), words)), ...best(COMMON_INDEX), ...(rest ? best(rest) : [])];
};
