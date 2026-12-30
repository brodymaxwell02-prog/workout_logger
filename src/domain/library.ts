import data from '../../assets/data/exercises.json';

export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Glutes', 'Calves', 'Abs', 'Forearms', 'Neck', 'Full body'] as const;
export const EQUIPMENT = [
  'Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Smith machine', 'Kettlebell', 'Bands', 'EZ bar', 'Landmine',
  'Trap bar', 'Plate', 'Suspension', 'Medicine ball', 'Exercise ball', 'Sandbag', 'Other',
] as const;
/** Equipment that makes sense without a number for the weight. */
const FREE = ['Bodyweight', 'Suspension', 'Bands', 'Exercise ball'];

export type Exercise = {
  id: string;
  name: string;
  /** The filter it is under, such as Legs. */
  group: string;
  /** The muscle itself, such as Quads. */
  muscle: string;
  equipment: string;
  also: string[];
  /** Held for time instead of counted in reps. */
  hold: boolean;
  common: boolean;
  own: boolean;
  /** Can be logged without a weight. */
  free: boolean;
  notes: string;
  flat: string;
  words: string;
};

export type OwnExercise = { id: string; name: string; muscle: string; equipment: string; notes: string; removed: boolean };

const flat = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');

type Basics = Pick<Exercise, 'id' | 'name' | 'group' | 'muscle' | 'equipment'> & Partial<Exercise> & { alias?: string };
const make = ({ alias = '', ...x }: Basics): Exercise => ({
  also: [], hold: false, common: false, own: false, notes: '',
  ...x,
  free: FREE.includes(x.equipment),
  flat: flat(x.name),
  words: [x.name, x.group, x.muscle, x.equipment, alias].join(' ').toLowerCase().replace(/-/g, ' '),
});

type Row = [id: string, name: string, group: string, muscle: string, equipment: string, also: string[], alias: string, hold: number, common: number];

export const LIBRARY: Exercise[] = (data as unknown as Row[]).map(([id, name, group, muscle, equipment, also, alias, hold, common]) =>
  make({ id, name, group, muscle, equipment, also, alias, hold: !!hold, common: !!common }),
);

const GROUPS = new Map(LIBRARY.map((x) => [x.muscle, x.group]));
/** The filter a muscle is under, such as Legs for Quads. */
export const groupOf = (muscle: string): string => GROUPS.get(muscle) ?? muscle;

export type Library = {
  /** Everything that can be picked, the person's own first. */
  list: Exercise[];
  /** Finds an exercise, or stands in for one that is gone, using the name history kept. */
  get(id: string, name: string): Exercise;
};

export const makeLibrary = (own: OwnExercise[]): Library => {
  const mine = own.map((x) => ({ ...make({ id: x.id, name: x.name, group: x.muscle, muscle: x.muscle, equipment: x.equipment, own: true, notes: x.notes }), removed: x.removed }));
  const all = new Map<string, Exercise>([...LIBRARY, ...mine].map((x) => [x.id, x]));
  return {
    list: [...mine.filter((x) => !x.removed).sort((a, b) => a.name.localeCompare(b.name)), ...LIBRARY],
    get: (id, name) => all.get(id) ?? make({ id, name, group: 'Full body', muscle: 'Full body', equipment: 'Other' }),
  };
};

const SHORT: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight', ext: 'extension', flies: 'fly', flyes: 'fly' };
const single = (w: string) =>
  SHORT[w] ??
  (w.length < 4 ? w : /(ch|sh|ss|x)es$/.test(w) ? w.slice(0, -2) : /[^e]ies$/.test(w) ? `${w.slice(0, -3)}y` : /[^s]s$/.test(w) ? w.slice(0, -1) : w);

export type Query = { text: string; muscle?: string | null; equipment?: string | null; mine?: boolean };

export const search = (library: Library, { text, muscle, equipment, mine }: Query): Exercise[] => {
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(single);
  const joined = words.join('');
  const found = library.list.filter(
    (x) =>
      (!mine || x.own) &&
      (!muscle || x.group === muscle) &&
      (!equipment || x.equipment === equipment) &&
      (!joined || x.flat.includes(joined) || words.every((w) => x.words.includes(w))),
  );
  if (!joined) return found;
  const rank = (x: Exercise) =>
    x.flat === joined ? 0 : x.common && x.flat.includes(joined) ? 1 : x.flat.startsWith(joined) ? 2 : x.common ? 3 : x.flat.includes(joined) ? 4 : 5;
  return found.map((x) => [rank(x), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
};

/** What is wrong with a name for the person's own exercise, or null. `id` is the exercise being renamed. */
export const nameProblem = (library: Library, name: string, id: string | null): string | null => {
  const n = name.trim();
  if (!n) return 'Enter a name.';
  const same = (x: Exercise) => (flat(n) ? x.flat === flat(n) : x.name === n);
  return library.list.some((x) => x.id !== id && same(x)) ? 'That name is taken.' : null;
};
