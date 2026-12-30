import { addDays } from './days';
import { total, type Food, type Macros } from './foods';
import { newId } from './workout';

export const SLOTS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<Slot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };

/** What was eaten at one meal of one day. The day is written like 2026-12-30. */
export type Meal = { day: string; slot: Slot; foods: Food[] };
export type Meals = Record<string, Meal>;
/** A meal kept to be logged again. */
export type SavedMeal = { id: string; name: string; foods: Food[] };
export type Goals = { protein: number; carbs: number; fat: number };

export const mealId = (day: string, slot: Slot): string => `${day} ${slot}`;
export const foodsAt = (meals: Meals, day: string, slot: Slot): Food[] => meals[mealId(day, slot)]?.foods ?? [];
export const foodsOn = (meals: Meals, day: string): Food[] => SLOTS.flatMap((s) => foodsAt(meals, day, s));

export const caloriesOf = (g: Goals): number => g.protein * 4 + g.carbs * 4 + g.fat * 9;

/** The average of the seven days before today, counting only days with food logged. */
export const average = (meals: Meals, today: string): { days: number; macros: Macros } | null => {
  const days = Array.from({ length: 7 }, (_, i) => foodsOn(meals, addDays(today, -1 - i))).filter((f) => f.length);
  if (!days.length) return null;
  return { days: days.length, macros: total(days.flat()).map((v) => v / days.length) as Macros };
};

/** Foods logged lately, newest first and once each, with the amount used last. */
export const recentFoods = (meals: Meals, most = 40): Food[] => {
  const found = new Map<string, Food>();
  const order = Object.values(meals).sort((a, b) => b.day.localeCompare(a.day) || SLOTS.indexOf(b.slot) - SLOTS.indexOf(a.slot));
  for (const { foods } of order)
    for (const f of [...foods].reverse()) {
      if (found.size >= most) return [...found.values()];
      if (!found.has(f.name)) found.set(f.name, f);
    }
  return [...found.values()];
};

/** The same foods, ready to be logged again. */
export const again = (foods: Food[]): Food[] => foods.map((f) => ({ ...f, id: newId() }));
