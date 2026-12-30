import { create } from 'zustand';
import { openStore } from '@/data/open';
import type { Op, Store } from '@/data/store';
import { addExercise, begin, finish, type Goal } from '@/domain/active';
import { makeBackup, readBackup } from '@/domain/backup';
import type { Food, OwnFood } from '@/domain/foods';
import { makeLibrary, type Library, type OwnExercise } from '@/domain/library';
import { foodsAt, mealId, type Meals, type SavedMeal, type Slot } from '@/domain/meals';
import { ME, readData, type Kind } from '@/domain/records';
import { mergeRoutines, PRESETS, type Routine, type SavedRoutine } from '@/domain/routines';
import { DEFAULTS, readSettings, type Settings } from '@/domain/settings';
import type { Workout } from '@/domain/workout';

type Toast = { text: string; action?: { title: string; run(): void } };

/** Everything the person saved, in memory. */
type Saved = {
  settings: Settings;
  /** Finished workouts, newest first. */
  workouts: Workout[];
  /** The workout going on now. */
  active: Workout | null;
  /** Ready-made routines with the person's changes, plus their own. */
  routines: Routine[];
  own: OwnExercise[];
  /** The person's own pictures, by exercise, and the one of the person. */
  photos: Record<string, string>;
  library: Library;
  /** Meals by their id, which is the day and the meal. */
  meals: Meals;
  /** Foods the person made, by name. */
  foods: OwnFood[];
  savedMeals: SavedMeal[];
};

type App = Saved & {
  /** `blocked` means the phone will not let the app save, so nothing else is shown. */
  status: 'loading' | 'ready' | 'blocked';
  toast: Toast | null;
  start(open?: () => Promise<Store>): Promise<void>;
  /** Reads everything again, in case another tab changed it. */
  refresh(): Promise<void>;
  set(patch: Partial<Settings>): Promise<void>;
  /** Saves the person's name and photo together. */
  saveProfile(name: string, photo: string | null): Promise<boolean>;
  say(text: string, action?: Toast['action']): void;
  clearToast(): void;

  /** Gives back false when a workout is already going. */
  startWorkout(from: { routine: Routine } | { workout: Workout } | null): boolean;
  change(step: (w: Workout) => Workout): Promise<void>;
  /** Gives back the finished workout, or null when there was nothing to save or it did not save. */
  finishWorkout(): Promise<Workout | null>;
  discardWorkout(): Promise<void>;
  /** Saves changes to a finished workout. Gives back false when it is gone or did not save. */
  saveWorkout(workout: Workout): Promise<boolean>;
  deleteWorkout(id: string): Promise<boolean>;

  saveRoutine(routine: Routine): Promise<boolean>;
  removeRoutine(id: string): Promise<boolean>;
  /** Puts removed ready-made routines back the way they came. */
  bringBack(ids: string[]): Promise<boolean>;
  saveOwn(exercise: OwnExercise, photo: string | null): Promise<boolean>;
  /** Removes an exercise with its photo and notes. Past workouts keep its name. */
  removeOwn(id: string): Promise<boolean>;
  setPhoto(exercise: string, photo: string | null): Promise<boolean>;

  /** Changes the foods of one meal. A meal left empty is not kept. */
  changeMeal(day: string, slot: Slot, step: (foods: Food[]) => Food[]): Promise<boolean>;
  saveFood(food: OwnFood): Promise<boolean>;
  /** Meals keep their own copy, so removing a food changes nothing that was logged. */
  removeFood(id: string): Promise<boolean>;
  saveMealAs(meal: SavedMeal): Promise<boolean>;
  removeSavedMeal(id: string): Promise<boolean>;

  backup(): Promise<string>;
  /** Replaces everything with a backup. Gives back the reason if it could not. */
  restore(text: string): Promise<string | null>;
  /** Deletes everything. Gives back false if it could not. */
  wipe(): Promise<boolean>;
};

const put = (kind: Kind, id: string, data: unknown): Op => ({ put: { kind, id, updatedAt: Date.now(), data } });
const remove = (kind: Kind, id: string): Op => ({ remove: { kind, id } });

const byName = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));
const newestFirst = (workouts: Workout[]) => [...workouts].sort((a, b) => b.start - a.start);

const read = async (store: Store): Promise<Saved> => {
  let settings = DEFAULTS;
  let active: Workout | null = null;
  const workouts: Workout[] = [];
  const routines: SavedRoutine[] = [];
  const own: OwnExercise[] = [];
  const photos: Record<string, string> = {};
  const meals: Meals = {};
  const foods: OwnFood[] = [];
  const savedMeals: SavedMeal[] = [];
  for (const { kind, id, data } of await store.all()) {
    // A damaged record is left where it is and skipped, so the rest still opens.
    if (kind === 'settings') settings = readSettings(data);
    else if (kind === 'photo') {
      const photo = readData(kind, data);
      if (photo) photos[id] = photo;
    } else if (kind === 'active') active = readData(kind, data);
    else if (kind === 'workout') workouts.push(...[readData(kind, data)].filter((x) => x !== null));
    else if (kind === 'routine') routines.push(...[readData(kind, data)].filter((x) => x !== null));
    else if (kind === 'exercise') own.push(...[readData(kind, data)].filter((x) => x !== null));
    else if (kind === 'meal') {
      const meal = readData(kind, data);
      if (meal) meals[mealId(meal.day, meal.slot)] = meal;
    } else if (kind === 'food') foods.push(...[readData(kind, data)].filter((x) => x !== null));
    else if (kind === 'savedmeal') savedMeals.push(...[readData(kind, data)].filter((x) => x !== null));
  }
  if (workouts.some((w) => w.id === active?.id)) active = null;
  return { settings, active, workouts: newestFirst(workouts), routines: mergeRoutines(routines), own, photos, library: makeLibrary(own), meals, foods: byName(foods), savedMeals: byName(savedMeals) };
};

export const makeApp = () =>
  create<App>()((set, get) => {
    let store: Store | undefined;
    let pending = 0;
    let failed = false;
    let edits = 0;
    /** Something may have been saved that is not shown yet. */
    let stale = false;
    let reading: Promise<void> | undefined;
    const opened = (): Store => {
      if (!store) throw new Error('Storage is not open');
      return store;
    };

    /** Shows what is saved, unless something changed while it was being read. Gives back whether it did. */
    const load = async () => {
      const before = edits;
      const saved = await read(opened());
      const good = edits === before && pending === 0;
      if (good) set(saved);
      return good;
    };

    /** Reads until everything saved is shown. While changes are being saved it waits, and the last one calls it again. */
    const catchUp = async () => {
      if (!stale || pending) return;
      reading ??= (async () => {
        try {
          while (stale && !pending) {
            stale = false;
            if (!(await load())) stale = true;
          }
        } catch {
          // What is shown stays, and the next change or opening tries again.
          stale = true;
        } finally {
          reading = undefined;
        }
      })();
      await reading;
    };

    /** Shows a change and saves it in the same moment, so closing the app right after a tap does not lose it. */
    const commit = async (ops: Op[], shown: Partial<Saved>): Promise<boolean> => {
      set(shown);
      pending++;
      edits++;
      let ok = true;
      try {
        await opened().write(ops);
      } catch {
        ok = false;
        failed = true;
        get().say('That did not save. Try again.');
      }
      // Only once every quick change has finished is it clear what was really saved.
      if (--pending === 0) {
        if (failed) stale = true;
        failed = false;
        await catchUp();
      }
      return ok;
    };

    const showRoutines = (changed: SavedRoutine[]) => {
      const ids = new Set(changed.map((x) => x.id));
      // Ready-made routines that were removed stay removed, because only the ones still shown are passed on.
      const rest: SavedRoutine[] = get().routines.filter((x) => !ids.has(x.id));
      const shown = new Set(rest.map((x) => x.id));
      const gone = PRESETS.filter((x) => !shown.has(x.id) && !ids.has(x.id)).map((x) => ({ id: x.id, removed: true as const }));
      return { routines: mergeRoutines([...rest, ...gone, ...changed]) };
    };
    const showOwn = (own: OwnExercise[]) => ({ own, library: makeLibrary(own) });
    const without = (photos: Record<string, string>, id: string) => Object.fromEntries(Object.entries(photos).filter(([k]) => k !== id));

    return {
      status: 'loading',
      toast: null,
      settings: DEFAULTS,
      workouts: [],
      active: null,
      routines: mergeRoutines([]),
      own: [],
      photos: {},
      library: makeLibrary([]),
      meals: {},
      foods: [],
      savedMeals: [],

      async start(open = openStore) {
        try {
          store = await open();
          set({ ...(await read(store)), status: 'ready' });
        } catch {
          set({ status: 'blocked' });
        }
      },
      async refresh() {
        if (get().status !== 'ready') return;
        stale = true;
        await catchUp();
      },
      async set(patch) {
        const settings = readSettings({ ...get().settings, ...patch });
        await commit([put('settings', 'main', settings)], { settings });
      },
      saveProfile(name, photo) {
        const settings = readSettings({ ...get().settings, name });
        const photos = without(get().photos, ME);
        return commit([put('settings', 'main', settings), photo ? put('photo', ME, photo) : remove('photo', ME)], {
          settings,
          photos: photo ? { ...photos, [ME]: photo } : photos,
        });
      },
      say: (text, action) => set({ toast: { text, action } }),
      clearToast: () => set({ toast: null }),

      startWorkout(from) {
        const { active, workouts, settings, library } = get();
        if (active) return false;
        const ctx = { workouts, unit: settings.units };
        const now = Date.now();
        let w = begin('Workout', null, now);
        if (from && 'routine' in from) {
          w = begin(from.routine.name, from.routine.id, now);
          for (const x of from.routine.exercises) {
            const goal: Goal = { sets: x.sets, reps: x.reps, weight: x.weight, unit: x.unit };
            w = addExercise(w, library.get(x.exercise, x.name), goal, ctx, x.group);
          }
        } else if (from) {
          w = begin(from.workout.name, from.workout.routine, now);
          for (const x of from.workout.exercises) w = addExercise(w, { ...library.get(x.exercise, x.name), hold: x.hold }, null, ctx, x.group);
        }
        void commit([put('active', 'now', w)], { active: w });
        return true;
      },
      async change(step) {
        const { active } = get();
        if (!active) return;
        const next = step(active);
        if (next !== active) await commit([put('active', 'now', next)], { active: next });
      },
      async finishWorkout() {
        const { active, workouts } = get();
        const done = active && finish(active, Date.now());
        if (!done) return null;
        const ok = await commit([remove('active', 'now'), put('workout', done.id, done)], {
          active: null,
          workouts: newestFirst([done, ...workouts]),
        });
        return ok ? done : null;
      },
      async discardWorkout() {
        await commit([remove('active', 'now')], { active: null });
      },
      async saveWorkout(workout) {
        const { workouts } = get();
        if (!workouts.some((w) => w.id === workout.id)) return false;
        return commit([put('workout', workout.id, workout)], { workouts: newestFirst(workouts.map((w) => (w.id === workout.id ? workout : w))) });
      },
      deleteWorkout: (id) => commit([remove('workout', id)], { workouts: get().workouts.filter((w) => w.id !== id) }),

      saveRoutine: (routine) => commit([put('routine', routine.id, routine)], showRoutines([routine])),
      removeRoutine(id) {
        const gone = { id, removed: true as const };
        // A ready-made routine needs a note that it was removed. Any other is simply deleted.
        const preset = PRESETS.some((r) => r.id === id);
        return commit([preset ? put('routine', id, gone) : remove('routine', id)], showRoutines([gone]));
      },
      async bringBack(ids) {
        const shown = new Set(get().routines.map((r) => r.id));
        // Only ones that are gone, so a second tap never undoes a change made in between.
        const back = PRESETS.filter((r) => ids.includes(r.id) && !shown.has(r.id));
        return back.length ? commit(back.map((r) => remove('routine', r.id)), showRoutines(back)) : true;
      },
      saveOwn(exercise, photo) {
        const { id } = exercise;
        const photos = without(get().photos, id);
        return commit([put('exercise', id, exercise), photo ? put('photo', id, photo) : remove('photo', id)], {
          ...showOwn([...get().own.filter((x) => x.id !== id), exercise]),
          photos: photo ? { ...photos, [id]: photo } : photos,
        });
      },
      removeOwn(id) {
        const { own, workouts, active, routines, photos } = get();
        const old = own.find((x) => x.id === id);
        const used = [...workouts, ...(active ? [active] : []), ...routines].some((w) => w.exercises.some((x) => x.exercise === id));
        const rest = own.filter((x) => x.id !== id);
        const left = old && used ? { ...old, notes: '', removed: true } : null;
        return commit([left ? put('exercise', id, left) : remove('exercise', id), remove('photo', id)], {
          ...showOwn(left ? [...rest, left] : rest),
          photos: without(photos, id),
        });
      },
      setPhoto(id, photo) {
        const photos = without(get().photos, id);
        return commit([photo ? put('photo', id, photo) : remove('photo', id)], { photos: photo ? { ...photos, [id]: photo } : photos });
      },

      changeMeal(day, slot, step) {
        const { [mealId(day, slot)]: _old, ...others } = get().meals;
        const id = mealId(day, slot);
        const meal = { day, slot, foods: step(foodsAt(get().meals, day, slot)) };
        return meal.foods.length ? commit([put('meal', id, meal)], { meals: { ...others, [id]: meal } }) : commit([remove('meal', id)], { meals: others });
      },
      saveFood: (food) => commit([put('food', food.id, food)], { foods: byName([...get().foods.filter((f) => f.id !== food.id), food]) }),
      removeFood: (id) => commit([remove('food', id)], { foods: get().foods.filter((f) => f.id !== id) }),
      saveMealAs: (meal) => commit([put('savedmeal', meal.id, meal)], { savedMeals: byName([...get().savedMeals.filter((m) => m.id !== meal.id), meal]) }),
      removeSavedMeal: (id) => commit([remove('savedmeal', id)], { savedMeals: get().savedMeals.filter((m) => m.id !== id) }),

      backup: async () => makeBackup(await opened().all(), new Date()),
      async restore(text) {
        const file = readBackup(text);
        if (!file.ok) return file.why;
        // The file is a backup of all this, so there is no need to ask for another one yet.
        const settings = readSettings({ ...readSettings(file.recs.find((r) => r.kind === 'settings')?.data), backedUp: Date.now(), remindAfter: null });
        const recs = file.recs.filter((r) => r.kind !== 'settings').map((rec) => ({ put: rec }));
        try {
          await opened().write([{ clear: true }, put('settings', 'main', settings), ...recs]);
        } catch {
          return 'That did not save, so nothing was changed.';
        }
        edits++;
        await load().catch(() => {});
        return null;
      },
      async wipe() {
        try {
          await opened().write([{ clear: true }]);
        } catch {
          return false;
        }
        edits++;
        await load().catch(() => {});
        return true;
      },
    };
  });

export const useApp = makeApp();
