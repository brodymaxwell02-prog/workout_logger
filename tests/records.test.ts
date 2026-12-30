import { describe, expect, it } from 'vitest';
import { makeBackup, readBackup } from '@/domain/backup';
import { readData, type Kind } from '@/domain/records';
import { PRESETS } from '@/domain/routines';
import { ex, set, workout } from './make';

const OATS = { id: 'f1', name: 'Oats', per: [380, 13, 68, 7], units: [['cup', 80], ['g', 1]], unit: 0, amount: 1.5 };
const good: [Kind, unknown][] = [
  ['workout', workout([ex('a', [set(135, 5), set(null, 8), set(60, 5, { unit: 'kg', type: 'amrap' })], { note: 'Seat 4', goal: { sets: 3, reps: 8 } })])],
  ['active', workout([ex('a', [set(1, null, { done: false, doneAt: null })])], { end: null, rest: { end: 5, length: 90 } })],
  ['routine', PRESETS[0]],
  ['routine', { id: 'ppl-1', removed: true }],
  ['exercise', { id: 'own-1', name: 'Mine', muscle: 'Legs', equipment: 'Machine', notes: '', removed: false }],
  ['photo', 'data:image/jpeg;base64,/9j/4AAQ'],
  ['meal', { day: '2026-12-30', slot: 'lunch', foods: [OATS] }],
  ['food', { id: 'food-1', name: 'Bar', label: [210, 20, 22, 7], serving: 60 }],
  ['food', { id: 'food-2', name: 'Shake', label: [210, 20, 22, 7], serving: null }],
  ['savedmeal', { id: 'meal-1', name: 'Usual', foods: [OATS] }],
];

describe('saved records', () => {
  it('come back unchanged when they are good', () => {
    for (const [kind, data] of good) expect(readData(kind, JSON.parse(JSON.stringify(data)))).toEqual(data);
  });
  it('are refused when they are not', () => {
    const w = good[0]![1] as ReturnType<typeof workout>;
    const s = w.exercises[0]!.sets[0]!;
    const withSet = (x: object) => ({ ...w, exercises: [{ ...w.exercises[0]!, sets: [{ ...s, ...x }] }] });
    const bad: [Kind, unknown][] = [
      ['workout', null], ['workout', 'x'], ['workout', { ...w, start: 'today' }], ['workout', { ...w, end: null }], ['workout', { ...w, exercises: {} }],
      ['workout', withSet({ weight: 'heavy' })], ['workout', withSet({ weight: -5 })], ['workout', withSet({ reps: 1e9 })], ['workout', withSet({ type: 'magic' })], ['workout', withSet({ unit: 'stone' })],
      ['routine', { id: 'x' }], ['routine', { ...PRESETS[0]!, exercises: [{}] }], ['exercise', { id: 'own-1' }],
      ['meal', { day: '2026-12-30', slot: 'brunch', foods: [] }], ['meal', { day: 'today', slot: 'lunch', foods: [] }],
      ...[{ unit: 5 }, { unit: 0.5 }, { amount: -1 }, { amount: 0 }, { per: [1, 2, 3] }, { per: [1, 2, 3, 'x'] }, { units: [] }, { units: [['cup', 0]] }, { name: 5 }].map((x): [Kind, unknown] => ['savedmeal', { id: 'm', name: 'M', foods: [{ ...OATS, ...x }] }]),
      ['food', { id: 'x', name: 'Bar', label: [210, 20, 22, 7], serving: 0 }], ['food', { id: 'x', name: 'Bar', label: [-1, 0, 0, 0], serving: null }],
      ['photo', 'https://example.com/track.png'], ['photo', 'data:text/html;base64,AAAA'], ['photo', 'data:image/svg+xml;base64,AAAA'], ['photo', 5],
    ];
    for (const [kind, data] of bad) expect(readData(kind, data), JSON.stringify([kind, data]).slice(0, 80)).toBeNull();
  });
  it('get their kilograms worked out again, so the numbers always agree', () => {
    const w = good[0]![1] as ReturnType<typeof workout>;
    const odd = { ...w, exercises: [{ ...w.exercises[0]!, sets: [{ ...w.exercises[0]!.sets[0]!, kg: 9999 }] }] };
    expect((readData('workout', odd) as typeof w).exercises[0]!.sets[0]!.kg).toBeCloseTo(61.235, 2);
  });
  it('travel in a backup, and one bad record refuses the whole file', () => {
    const recs = good.map(([kind, data], i) => ({ kind, id: String(i), updatedAt: 1, data }));
    expect(readBackup(makeBackup(recs, new Date(0)))).toEqual({ ok: true, recs });
    expect(readBackup(makeBackup([...recs, { kind: 'photo', id: 'z', updatedAt: 1, data: 'x' }], new Date(0))).ok).toBe(false);
  });
  it('from the first version of the app still open', () => {
    expect(readBackup('{"app":"workout-logger","version":1,"records":[{"kind":"settings","id":"main","updatedAt":1,"data":{"units":"kg"}}]}').ok).toBe(true);
  });
});
