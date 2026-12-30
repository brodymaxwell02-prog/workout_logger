import { describe, expect, it } from 'vitest';
import all from '../assets/data/foods-all.json';
import { amountText, asFood, COMMON, fromLabel, macros, makeIndex, readLabel, searchFoods, shortName, stepAmount, switchUnit, total, type Food, type Row } from '@/domain/foods';
import { readData } from '@/domain/records';

const rows = all as unknown as Row[];
const index = makeIndex([...rows]);
const egg = asFood(COMMON.find((r) => r[0] === 'Egg')!);
const names = (text: string, own: Food[] = []) => searchFoods(text, { own, rest: index }).map((x) => asFood(x).name);
const food = (more: Partial<Food> = {}): Food => ({ id: 'f', name: 'Oats', per: [380, 13, 68, 7], units: [['cup', 80], ['g', 1], ['oz', 28.35]], unit: 0, amount: 1, ...more });

describe('nutrition', () => {
  it('follows the amount and the unit', () => {
    expect(macros(egg)).toEqual([71.5, 6.3, 0.35, 4.75]);
    expect(macros({ ...egg, amount: 2 })[0]).toBe(143);
    expect(macros(food({ amount: 0.5 }))[0]).toBeCloseTo(152);
    expect(macros(food({ unit: 1, amount: 50 }))[0]).toBeCloseTo(190);
    expect(total([food(), egg])[0]).toBeCloseTo(304 + 71.5);
    expect(total([])).toEqual([0, 0, 0, 0]);
  });
  it('changes unit without changing how much it is, as closely as makes sense', () => {
    expect(switchUnit(food(), 1)).toMatchObject({ unit: 1, amount: 80 });
    expect(switchUnit(food({ unit: 1, amount: 100 }), 0)).toMatchObject({ unit: 0, amount: 1.25 });
    // Never down to nothing.
    expect(switchUnit(food({ unit: 1, amount: 1 }), 0).amount).toBe(0.25);
  });
  it('never goes past what can be saved', () => {
    const most = switchUnit(food({ amount: 9999 }), 1);
    expect(most.amount).toBe(9999);
    expect(stepAmount(most, 1).amount).toBe(9999);
  });
  it('steps by a sensible amount and never to zero', () => {
    const steps = (f: Food, ...by: (1 | -1)[]) => by.reduce((x, s) => stepAmount(x, s), f).amount;
    expect(steps(food(), 1)).toBe(2);
    expect(steps(food(), -1)).toBe(0.75);
    expect(steps(food({ amount: 0.25 }), -1)).toBe(0.25);
    expect(steps(food({ unit: 1, amount: 100 }), 1)).toBe(110);
    expect(steps(food({ unit: 1, amount: 5 }), -1)).toBe(1);
    expect(steps(food({ unit: 2, amount: 4 }), 1)).toBe(5);
  });
  it('is written in plain words', () => {
    expect(amountText(food())).toBe('1 cup');
    expect(amountText(food({ amount: 1.5 }))).toBe('1.5 cups');
    expect(amountText(food({ unit: 1, amount: 80 }))).toBe('80 g');
    expect(amountText(food({ units: [['cup, chopped', 140]], amount: 2 }))).toBe('2 cups, chopped');
    expect(amountText(food({ units: [['large', 50]], amount: 3 }))).toBe('3 large');
    expect(amountText(food({ units: [['berry', 5]], amount: 3 }))).toBe('3 berries');
  });
});

it('names are cut short for messages', () => {
  expect(shortName('Chicken Breast, Cooked')).toBe('Chicken Breast');
  expect(shortName('Protein bar with a rather long name')).toBe('Protein bar with a rat...');
});

describe('the food list', () => {
  it('is complete, and every row can be used', () => {
    expect(COMMON.length + rows.length).toBe(13552);
    for (const r of [...COMMON, ...rows]) {
      const f = asFood(r);
      const m = macros(f);
      if (!f.name || !f.units[f.unit] || !(f.amount > 0) || m.some((v) => !(v >= 0 && v < 1e5)) || !readData('savedmeal', { id: 'm', name: 'M', foods: [f] })) throw new Error(JSON.stringify(r));
    }
  });
  it('puts plain foods first', () => {
    expect(names('egg')[0]).toBe('Egg');
    expect(names('eggs')[0]).toBe('Egg');
    expect(names('chicken breast')[0]).toBe('Chicken Breast, Cooked');
    expect(names('grilled chicken')).toContain('Chicken Breast, Cooked');
    expect(names('BANANA!')[0]).toBe('Banana');
    expect(names('zzzz')).toEqual([]);
  });
  it('matches whole beginnings of words, not any letters inside', () => {
    expect(names('ham').slice(0, 5).every((n) => /\bham/i.test(n))).toBe(true);
  });
  it('shows the common foods before anything is typed, and the person’s own first', () => {
    expect(names('')).toHaveLength(COMMON.length);
    expect(names('', [food({ name: 'My shake' })])[0]).toBe('My shake');
    expect(names('banana', [food({ name: 'Banana shake' })])[0]).toBe('Banana shake');
  });
  it('still works before the full list has loaded', () => {
    expect(searchFoods('egg', { own: [], rest: null }).map((x) => asFood(x).name)).toContain('Egg');
  });
  it('searches fast enough to follow typing', () => {
    const t = performance.now();
    for (const q of ['c', 'ch', 'chi', 'chicken', 'chicken soup', 'rice white cooked']) searchFoods(q, { own: [], rest: index });
    expect((performance.now() - t) / 6).toBeLessThan(40);
  });
});

describe('a food from its label', () => {
  const label = { id: 'x', name: 'Bar', label: [210, 20, 22, 7] as const, serving: 60 };
  it('gives back the label for one serving', () => {
    const f = fromLabel({ ...label, label: [...label.label] });
    expect(macros(f).map((v) => Math.round(v * 100) / 100)).toEqual([210, 20, 22, 7]);
    expect(macros(switchUnit(f, 1)).map(Math.round)).toEqual([210, 20, 22, 7]);
    expect(f.units.map((u) => u[0])).toEqual(['serving', 'g', 'oz']);
  });
  it('says what is missing, and works out calories left empty', () => {
    const say = (more: object) => { const r = readLabel({ name: 'Bar', protein: 20, carbs: 22, fat: 7, calories: null, serving: 60, ...more }, ['Shake']); return 'problem' in r ? r.problem : r.label; };
    expect(say({})).toEqual([231, 20, 22, 7]);
    expect(say({ calories: 210 })).toEqual([210, 20, 22, 7]);
    expect(say({ carbs: null, fat: null })).toEqual([80, 20, 0, 0]);
    expect(say({ name: ' ' })).toBe('Give the food a name.');
    expect(say({ name: 'shake' })).toBe('You already have a food with that name.');
    expect(say({ protein: null, carbs: null, fat: null })).toBe('Fill in at least one number from the label.');
    expect(say({ protein: null, carbs: null, fat: null, calories: 0 })).toEqual([0, 0, 0, 0]);
    // So little weight would make the numbers for 100 grams impossible.
    expect(say({ serving: 0.5 })).toBe('One serving has to weigh at least 1 gram. Leave it empty if you do not know.');
  });
  it('offers only servings when the weight is not known', () => {
    const f = fromLabel({ ...label, label: [...label.label], serving: null });
    expect(f.units).toHaveLength(1);
    expect(Math.round(macros({ ...f, amount: 2 })[0])).toBe(420);
  });
});
