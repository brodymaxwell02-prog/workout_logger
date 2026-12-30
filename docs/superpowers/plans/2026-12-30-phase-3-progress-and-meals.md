# Phase 3: Progress and Meals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Someone can see how they are improving, fix a past workout, and log what they eat.

**Architecture:** Records, charts and totals are never saved. `domain/` works them out from the workouts each time those change, so editing or deleting one corrects everything. Meals are records in the same store, one per day and meal. Charts are one component drawn with react-native-svg.

**Tech Stack:** Phase 2 stack. Nothing new to install.

**Spec:** `docs/superpowers/specs/2026-12-29-workout-logger-design.md`

## Global Constraints

Everything in the earlier plans' Global Constraints still holds. In addition:

- The numbers follow the spec's "Rules for the numbers" exactly: Epley, sets above 12 reps left out of the estimate, warm-ups never count, a tie is not a record, the first time is a baseline, half credit for secondary muscles.
- Date ranges: 7 days, 30 days, 90 days, 6 months, 1 year, all time.
- One chart, one scale, one color. Every value in a chart can also be read as a list.
- Each logged food keeps its own copy of the nutrition.
- No calorie goal is suggested. Goals are off until the person sets them.
- Nothing is sent anywhere. The food list is on the phone and works offline.
- The privacy policy, health notice and credits change in the same commit as what they describe.
- Left for phase 4: photo estimates. Out: barcodes, vitamins.

## Review Focus

1. A past workout is edited, moved to another day or deleted: records, charts, calendar, streak and next time's numbers all agree with it.
2. The person switches between lb and kg: records are the same ones, and no tie turns into a record from rounding.
3. Little data: no workouts, one workout, nothing in the range, an exercise with no weight. No broken chart, no "NaN".
4. Clock changes and midnight: days, weeks and the meal day stay right across daylight saving and when the app is left open overnight.
5. Foods with odd numbers: a label with calories but no macros, blank or zero amounts, a serving with no weight in grams.

---

### Task 1: Records and progress numbers

**Files:** Create `src/domain/{bests,progress,days}.ts`. Test `tests/{bests,progress}.test.ts`.

**Interfaces, produced:**
- `BestKind = 'weight'|'e1rm'|'reps'|'time'|'volume'`; `Best = { kind, kg: number|null, count: number|null, at, workout }`
- `type Hit = { exercise, name, best: Best } | { exercise: null, name: null, best: { kind: 'longest'|'total', value, at, workout } }`
- `insights(workouts): { hits: Map<workoutId, Hit[]>; bests: Map<exerciseId, Partial<Record<BestKind, Best>>>; longest, total }`, remembered per workouts array
- `liveHit(workouts, active, i, j): Best | null` for a set that was just checked
- `e1rm(kg, reps): number | null`
- `Range = '7'|'30'|'90'|'180'|'365'|'all'`, `RANGES`, `since(range, now): number`
- `Measure = 'e1rm'|'weight'|'reps'|'volume'|'time'`, `measuresOf(workouts, exercise)`, `points(workouts, exercise, measure, from): { at, value }[]`
- `buckets(workouts, range, now, weekStart, value): { from, to, value }[]`: days for 7, weeks up to 6 months, months after that, years past 3 years
- `breakdown(workouts, library, by: 'muscle'|'exercise'): { name, sets, kg }[]`, `logged(workouts): { id, name, times }[]`
- `ticks(min, max, fromZero): number[]`
- `dayKey(time): 'YYYY-MM-DD'`, `fromKey(key): Date`, `addDays(key, n)`, `monthOf(year, month, weekStart): (Date|null)[]`

- [ ] Write failing tests for each rule in the spec, plus Review Focus 1 to 4. Assisted machines never set weight records, since more weight is more help. Run: FAIL. Implement. Run: PASS. Commit.

### Task 2: Progress tab, charts and records

**Files:** Create `src/components/{Chart,Bars,ExerciseProgress,Bests}.tsx`, `src/app/records.tsx`. Modify `src/app/(tabs)/{progress,index,profile}.tsx`, `src/app/{exercise,history,workout}.tsx`, `src/components/WorkoutRows.tsx`. Test `e2e/progress.mjs`.

**Interfaces, produced:** `<Chart label kind='line'|'bar' points={{ at, title, value }[]} show={(v) => string} fromZero? />`: drag, hover or arrow keys read out a point; "Show as a list" swaps it for rows.

- [ ] One row of ranges above everything it changes: totals, a chart of weight lifted, workouts or minutes, one exercise's progress, a breakdown by muscle or exercise, records. New records show when a set is checked, when a workout is finished, in history, on Home and on their own screen. Reduced motion is respected.

### Task 3: Calendar and editing past workouts

**Files:** Create `src/components/{Calendar,ExerciseCard}.tsx`, `src/app/edit-workout.tsx`. Modify `src/app/(tabs)/workouts.tsx`, `src/app/{workout,history}.tsx`, `src/domain/active.ts`, `src/state/app.ts`. Test `tests/active.test.ts`, `tests/app-state.test.ts`, `e2e/history.mjs`.

**Interfaces, produced:** `settle(workout, isFree): { workout } | { problem }`; `useApp().saveWorkout(workout): Promise<boolean>`; `<Calendar month marked onDay last />`

- [ ] The month shows trained days, and tapping one opens it. Editing covers the name, day, start time, length, note, exercises and sets. Leaving with changes asks. A set with missing numbers is pointed out, never dropped quietly. The logger and the editor share one exercise card.

### Task 4: Meals

**Files:** Create `src/domain/{foods,meals}.ts`, `assets/data/{foods,foods-all}.json`, `src/components/{FoodSheet,FoodForm,Macros}.tsx`, `src/app/add-food.tsx`. Modify `src/domain/{records,settings,backup}.ts`, `src/state/app.ts`, `src/app/(tabs)/meals.tsx`, `src/content/legal.ts`, `docs/legal/README.md`, `tools/foods/build.py`. Test `tests/{foods,meals,records,backup,app-state}.test.ts`, `e2e/meals.mjs`.

**Interfaces, produced:**
- `Food = { id, name, per: [cal, protein, carbs, fat], units: [label, grams][], unit: number, amount: number }`, nutrition per 100 g
- `SLOTS = ['breakfast','lunch','dinner','snacks']`; `Meal = { day, slot, foods }`, record id `"2026-12-30 lunch"`; `OwnFood = Food & { serving: number|null }`; `SavedMeal = { id, name, foods }`
- `Kind` gains `meal | food | savedmeal`; `Settings` gains `goals: { protein, carbs, fat } | null`; backup version 3, older files still open
- `macros(food)`, `total(foods)`, `amountText(food)`, `switchUnit(food, i)`, `stepAmount(food, sign)`, `caloriesOf(goals)`, `fromLabel(...)`, `searchFoods(...)`, `recentFoods(meals)`, `average(meals, today)`
- `useApp` gains `meals, foods, savedMeals`, `setMeal`, `saveFood`, `removeFood`, `saveMealAs`, `removeSavedMeal`

- [ ] Search all 13,552 foods offline, add with one tap or set the amount first, edit, remove with Undo, save and reuse meals, copy from the day before, create foods from a label, goals, a 7-day average.

### Task 5: Finish

- [ ] README, spec wording, every new screen in `e2e/screens.mjs` and `e2e/offline.mjs`, speed with 800 workouts and a year of meals, iOS compile. Self-review the whole diff. Push, check GitHub's Chrome and Safari runs, then the live site.
