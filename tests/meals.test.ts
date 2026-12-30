import { describe, expect, it } from 'vitest';
import type { Food } from '@/domain/foods';
import { average, caloriesOf, mealId, recentFoods, type Meal } from '@/domain/meals';

const food = (name: string, cal = 100, amount = 1): Food => ({ id: `${name}-${amount}`, name, per: [cal, 10, 10, 2], units: [['serving', 100]], unit: 0, amount });
const meals = (...list: [string, Meal['slot'], Food[]][]) => Object.fromEntries(list.map(([day, slot, foods]) => [mealId(day, slot), { day, slot, foods }]));

describe('goals', () => {
  it('count 4 calories for protein and carbs and 9 for fat', () => {
    expect(caloriesOf({ protein: 180, carbs: 260, fat: 75 })).toBe(2435);
  });
});

describe('the daily average', () => {
  it('covers the seven days before today, counting only days with food', () => {
    const m = meals(
      ['2026-12-30', 'lunch', [food('today', 9000)]],
      ['2026-12-29', 'lunch', [food('a', 1000)]], ['2026-12-29', 'dinner', [food('b', 1000)]],
      ['2026-12-23', 'lunch', [food('c', 1000)]],
      ['2026-12-22', 'lunch', [food('too old', 9000)]],
    );
    expect(average(m, '2026-12-30')).toMatchObject({ days: 2, macros: [1500, 15, 15, 3] });
    expect(average(meals(['2026-12-30', 'lunch', [food('a')]]), '2026-12-30')).toBeNull();
    expect(average({}, '2026-12-30')).toBeNull();
  });
});

describe('recent foods', () => {
  it('are newest first, once each, with the amount used last', () => {
    const m = meals(
      ['2026-12-28', 'breakfast', [food('Oats', 100, 3), food('Egg')]],
      ['2026-12-30', 'breakfast', [food('Oats', 100, 2)]],
      ['2026-12-30', 'dinner', [food('Rice'), food('Fish')]],
    );
    expect(recentFoods(m).map((f) => [f.name, f.amount])).toEqual([['Fish', 1], ['Rice', 1], ['Oats', 2], ['Egg', 1]]);
    expect(recentFoods(m, 2)).toHaveLength(2);
  });
});
