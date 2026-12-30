import { describe, expect, it } from 'vitest';
import type { Op, Store } from '@/data/store';
import { makeBackup } from '@/domain/backup';
import type { Rec } from '@/domain/records';
import { addSet, editSet, toggleSet } from '@/domain/active';
import { PRESETS } from '@/domain/routines';
import { DEFAULTS } from '@/domain/settings';
import type { Workout } from '@/domain/workout';
import { makeApp } from '@/state/app';

/** A store in memory that can be slow or broken on demand. */
const fake = (start: Rec[] = []) => {
  let recs = [...start];
  let last: Promise<unknown> = Promise.resolve();
  const s = {
    writes: [] as Op[][],
    broken: false,
    all: async () => recs,
    get: async (kind: string, id: string) => recs.find((r) => r.kind === kind && r.id === id),
    // Like the real ones, this applies writes in the order they were asked for.
    write: (ops: Op[]) => {
      s.writes.push(ops);
      const mine = last.then(() => s.apply(ops));
      last = mine.catch(() => {});
      return mine;
    },
    apply: async (ops: Op[]) => {
      await new Promise((r) => setTimeout(r, Math.random() * 5));
      if (s.broken) throw new Error('full');
      for (const op of ops) {
        if ('clear' in op) recs = [];
        else {
          const k = 'put' in op ? op.put : op.remove;
          recs = recs.filter((r) => r.kind !== k.kind || r.id !== k.id);
          if ('put' in op) recs.push(op.put);
        }
      }
    },
    close: async () => {},
    now: () => recs,
  };
  return s satisfies Store & Record<string, unknown>;
};
const saved = (data: unknown): Rec => ({ kind: 'settings', id: 'main', updatedAt: 1, data });
const started = async (s: ReturnType<typeof fake>) => {
  const app = makeApp();
  await app.getState().start(async () => s);
  return app;
};

describe('opening the app', () => {
  it('uses the saved settings', async () => {
    const app = await started(fake([saved({ look: 'light' })]));
    expect(app.getState()).toMatchObject({ status: 'ready', settings: { ...DEFAULTS, look: 'light' } });
  });
  it('says so when the phone will not let it save, and can try again', async () => {
    const app = makeApp();
    await app.getState().start(async () => Promise.reject(new Error('blocked')));
    expect(app.getState().status).toBe('blocked');
    await app.getState().start(async () => fake());
    expect(app.getState().status).toBe('ready');
  });
});

describe('changing settings', () => {
  it('shows at once and saves, with the last quick change winning', async () => {
    const s = fake();
    const app = await started(s);
    const done = [app.getState().set({ look: 'light' }), app.getState().set({ units: 'kg' }), app.getState().set({ look: 'dark' })];
    expect(app.getState().settings).toMatchObject({ look: 'dark', units: 'kg' });
    await Promise.all(done);
    expect(s.now().map((r) => r.data)).toEqual([{ ...DEFAULTS, units: 'kg' }]);
  });
  it('hands every change to storage at once, so closing the app right away loses nothing', async () => {
    const s = fake();
    const app = await started(s);
    const done = [app.getState().set({ look: 'light' }), app.getState().set({ units: 'kg' })];
    expect(s.writes).toHaveLength(2);
    await Promise.all(done);
  });
  it('shows what is really saved when one of two quick changes fails', async () => {
    const s = fake();
    const app = await started(s);
    const real = s.apply;
    s.apply = async () => {
      s.apply = real;
      throw new Error('full');
    };
    await Promise.all([app.getState().set({ look: 'light' }), app.getState().set({ units: 'kg' })]);
    expect(app.getState().settings).toEqual(s.now()[0]?.data);
  });
  it('goes back and says so when saving fails', async () => {
    const s = fake([saved({ look: 'light' })]);
    const app = await started(s);
    s.broken = true;
    await app.getState().set({ look: 'dark' });
    expect(app.getState().settings.look).toBe('light');
    expect(app.getState().toast?.text).toBe('That did not save. Try again.');
  });
});

describe('backup, restore and delete', () => {
  it('restores a backup made on another phone in one write', async () => {
    const other = await started(fake([saved({ units: 'kg', look: 'light' })]));
    const text = await other.getState().backup();
    const s = fake([saved({})]);
    const app = await started(s);
    expect(await app.getState().restore(text)).toBeNull();
    expect(app.getState().settings).toMatchObject({ units: 'kg', look: 'light' });
    expect(s.writes).toHaveLength(1);
    expect(s.now()).toHaveLength(1);
  });
  it('changes nothing when the file is refused or cannot be saved', async () => {
    const s = fake([saved({ units: 'kg' })]);
    const app = await started(s);
    expect(await app.getState().restore('junk')).toBe('That is not a backup file from The Maine Fitness App.');
    s.broken = true;
    expect(await app.getState().restore(makeBackup([], new Date()))).toBe('That did not save, so nothing was changed.');
    expect(app.getState().settings.units).toBe('kg');
    expect(s.now()).toHaveLength(1);
  });
  it('deletes every record', async () => {
    const s = fake([saved({ look: 'light' })]);
    const app = await started(s);
    const change = app.getState().set({ units: 'kg' });
    expect(await app.getState().wipe()).toBe(true);
    await change;
    expect(s.now()).toEqual([]);
    expect(app.getState().settings).toEqual(DEFAULTS);
  });
  it('says so when deleting fails', async () => {
    const s = fake([saved({ look: 'light' })]);
    const app = await started(s);
    s.broken = true;
    expect(await app.getState().wipe()).toBe(false);
    expect(app.getState().settings.look).toBe('light');
  });
});

describe('a workout', () => {
  const kinds = (s: ReturnType<typeof fake>) => s.now().map((r) => r.kind).sort();
  const check = (free = true) => (w: Workout) => {
    const r = toggleSet(editSet(w, 0, 0, { weight: 100, reps: 5 }, 'lb'), 0, 0, { now: Date.now(), rest: 90, free });
    return 'workout' in r ? r.workout : w;
  };
  it('is saved from the first moment, and is there after the app was closed', async () => {
    const s = fake();
    const app = await started(s);
    expect(app.getState().startWorkout({ routine: PRESETS[0]! })).toBe(true);
    void app.getState().change(check());
    expect(s.writes).toHaveLength(2);
    await app.getState().change((w) => addSet(w, 0, 'lb'));
    const again = await started(fake(s.now()));
    expect(again.getState().active).toEqual(app.getState().active);
    expect(again.getState().active).toMatchObject({ name: 'Push Day', routine: 'ppl-1', rest: { length: 90 } });
    expect(again.getState().active!.exercises[0]!.sets).toHaveLength(4);
  });
  it('is not replaced by starting another', async () => {
    const app = await started(fake());
    app.getState().startWorkout(null);
    const { id } = app.getState().active!;
    expect(app.getState().startWorkout({ routine: PRESETS[1]! })).toBe(false);
    expect(app.getState().active!.id).toBe(id);
  });
  it('moves into history in one write', async () => {
    const s = fake();
    const app = await started(s);
    app.getState().startWorkout({ routine: PRESETS[0]! });
    expect(await app.getState().finishWorkout()).toBeNull();
    await app.getState().change(check());
    const before = s.writes.length;
    const done = await app.getState().finishWorkout();
    expect(s.writes).toHaveLength(before + 1);
    expect(kinds(s)).toEqual(['workout']);
    expect(app.getState()).toMatchObject({ active: null, workouts: [{ id: done!.id }] });
  });
  it('stays open when finishing could not be saved', async () => {
    const s = fake();
    const app = await started(s);
    app.getState().startWorkout({ routine: PRESETS[0]! });
    await app.getState().change(check());
    s.broken = true;
    expect(await app.getState().finishWorkout()).toBeNull();
    expect(app.getState().active!.exercises[0]!.sets[0]!.done).toBe(true);
    expect(app.getState().workouts).toEqual([]);
  });
  it('saves a changed past workout in one step and puts it where its new day belongs', async () => {
    const s = fake();
    const app = await started(s);
    const make = (id: string, start: number): Workout => ({ id, name: id, routine: null, start, end: start + 6e4, note: '', rest: null, exercises: [] });
    await s.write([['a', 100], ['b', 200], ['c', 300]].map(([id, t]) => ({ put: { kind: 'workout' as const, id: id as string, updatedAt: 1, data: make(id as string, t as number) } })));
    await app.getState().refresh();
    expect(app.getState().workouts.map((w) => w.id)).toEqual(['c', 'b', 'a']);
    const writes = s.writes.length;
    expect(await app.getState().saveWorkout(make('c', 50))).toBe(true);
    expect(s.writes.length).toBe(writes + 1);
    expect(app.getState().workouts.map((w) => w.id)).toEqual(['b', 'a', 'c']);
    expect(s.now()).toHaveLength(3);
    // One that was deleted in another tab does not come back.
    expect(await app.getState().saveWorkout(make('gone', 50))).toBe(false);
    expect(s.now()).toHaveLength(3);
  });
  it('can be repeated, filled in with last time', async () => {
    const app = await started(fake());
    app.getState().startWorkout({ routine: PRESETS[0]! });
    await app.getState().change(check());
    const done = (await app.getState().finishWorkout())!;
    app.getState().startWorkout({ workout: done });
    expect(app.getState().active).toMatchObject({ name: 'Push Day', exercises: [{ exercise: 'benchpress', sets: [{ weight: 100, reps: 5, done: false }] }] });
    await app.getState().discardWorkout();
    expect(app.getState().active).toBeNull();
    await app.getState().deleteWorkout(done.id);
    expect(app.getState().workouts).toEqual([]);
  });
  it('that is already in history does not come back as unfinished', async () => {
    const s = fake();
    const app = await started(s);
    app.getState().startWorkout({ routine: PRESETS[0]! });
    await app.getState().change(check());
    const left = s.now().find((r) => r.kind === 'active')!;
    await app.getState().finishWorkout();
    expect((await started(fake([...s.now(), left]))).getState().active).toBeNull();
  });
  it('started in another tab is picked up, not overwritten', async () => {
    const s = fake();
    const [one, two] = [await started(s), await started(s)];
    one.getState().startWorkout({ routine: PRESETS[0]! });
    await one.getState().change(check());
    await two.getState().refresh();
    expect(two.getState().active).toEqual(one.getState().active);
    expect(two.getState().startWorkout(null)).toBe(false);
  });
  it('typed into while the app is catching up keeps what was typed', async () => {
    const s = fake();
    const app = await started(s);
    app.getState().startWorkout({ routine: PRESETS[0]! });
    await app.getState().change(check());
    const catchingUp = app.getState().refresh();
    const typed = app.getState().change((w) => ({ ...w, note: 'Felt good' }));
    await Promise.all([catchingUp, typed]);
    expect(app.getState().active!.note).toBe('Felt good');
  });
});

describe('routines, own exercises and photos', () => {
  const own = { id: 'own-1', name: 'My Press', muscle: 'Chest', equipment: 'Machine', notes: 'Seat 4', removed: false };
  const photo = 'data:image/jpeg;base64,AAAA';
  it('remember changes to ready-made routines', async () => {
    const s = fake();
    const app = await started(s);
    await app.getState().saveRoutine({ ...PRESETS[0]!, name: 'Push!' });
    await app.getState().removeRoutine('ppl-2');
    const again = (await started(fake(s.now()))).getState().routines;
    expect(again).toHaveLength(14);
    expect(again[0]!.name).toBe('Push!');
  });
  it('forget a removed exercise, its photo and its notes', async () => {
    const s = fake();
    const app = await started(s);
    await app.getState().saveOwn(own, photo);
    expect(app.getState().library.list[0]!.name).toBe('My Press');
    expect(app.getState().photos).toEqual({ 'own-1': photo });
    await app.getState().removeOwn('own-1');
    expect(s.now()).toEqual([]);
    expect(app.getState().photos).toEqual({});
  });
  it('keep only the name, muscle and equipment when a routine still uses it', async () => {
    const s = fake();
    const app = await started(s);
    await app.getState().saveOwn(own, photo);
    const base = PRESETS[0]!;
    await app.getState().saveRoutine({ ...base, exercises: [{ ...base.exercises[0]!, exercise: 'own-1', name: 'My Press' }] });
    await app.getState().removeOwn('own-1');
    expect(s.now().filter((r) => r.kind !== 'routine').map((r) => r.data)).toEqual([{ ...own, notes: '', removed: true }]);
    expect(app.getState().library.get('own-1', '?').name).toBe('My Press');
  });
  it('skip a damaged record instead of failing to open', async () => {
    const app = await started(fake([{ kind: 'workout', id: 'x', updatedAt: 1, data: { nope: 1 } }, saved({ units: 'kg' })]));
    expect(app.getState()).toMatchObject({ status: 'ready', workouts: [], settings: { units: 'kg' } });
  });
});

describe('meals', () => {
  const oats = { id: 'f1', name: 'Oats', per: [380, 13, 68, 7] as [number, number, number, number], units: [['cup', 80]] as [string, number][], unit: 0, amount: 1 };
  it('are saved by day and meal, and an empty one is not kept', async () => {
    const s = fake();
    const app = await started(s);
    await app.getState().changeMeal('2026-12-30', 'lunch', (l) => [...l, oats]);
    await app.getState().changeMeal('2026-12-30', 'lunch', (l) => [...l, { ...oats, id: 'f2' }]);
    expect(s.now()).toHaveLength(1);
    expect(s.now()[0]).toMatchObject({ kind: 'meal', id: '2026-12-30 lunch', data: { foods: [{ id: 'f1' }, { id: 'f2' }] } });
    expect((await started(s)).getState().meals['2026-12-30 lunch']!.foods).toHaveLength(2);
    await app.getState().changeMeal('2026-12-30', 'lunch', () => []);
    expect(s.now()).toHaveLength(0);
    expect(app.getState().meals).toEqual({});
  });
  it('keep two quick changes', async () => {
    const s = fake();
    const app = await started(s);
    const add = (id: string) => app.getState().changeMeal('2026-12-30', 'lunch', (l) => [...l, { ...oats, id }]);
    await Promise.all([add('a'), add('b'), add('c')]);
    expect((s.now()[0]!.data as { foods: unknown[] }).foods).toHaveLength(3);
  });
  it('keep their own copy of a food that is changed or removed later', async () => {
    const s = fake();
    const app = await started(s);
    const bar = { id: 'food-1', name: 'Bar', label: [210, 20, 22, 7] as [number, number, number, number], serving: 60 };
    await app.getState().saveFood(bar);
    await app.getState().changeMeal('2026-12-30', 'snacks', () => [{ ...oats, name: 'Bar' }]);
    await app.getState().saveFood({ ...bar, label: [1, 1, 1, 1] });
    expect(app.getState().foods).toHaveLength(1);
    await app.getState().removeFood('food-1');
    expect(app.getState().foods).toEqual([]);
    expect(app.getState().meals['2026-12-30 snacks']!.foods[0]!.per).toEqual(oats.per);
    await app.getState().saveMealAs({ id: 'm1', name: 'Usual', foods: [oats] });
    expect((await started(s)).getState().savedMeals.map((m) => m.name)).toEqual(['Usual']);
    await app.getState().removeSavedMeal('m1');
    expect(s.now()).toHaveLength(1);
  });
});

describe('looking after the log', () => {
  it('brings removed ready-made routines back as they came', async () => {
    const s = fake();
    const app = await started(s);
    await app.getState().saveRoutine({ ...PRESETS[1]!, name: 'Changed' });
    await app.getState().removeRoutine(PRESETS[1]!.id);
    expect(app.getState().routines).toHaveLength(14);
    expect(await app.getState().bringBack([PRESETS[1]!.id])).toBe(true);
    expect(app.getState().routines[1]).toEqual(PRESETS[1]);
    expect(s.now()).toHaveLength(0);
  });
  it('counts restoring a backup as having one', async () => {
    const app = await started(fake());
    const before = Date.now();
    expect(await app.getState().restore(makeBackup([saved({ look: 'light', backedUp: 5 })], new Date()))).toBeNull();
    expect(app.getState().settings.look).toBe('light');
    expect(app.getState().settings.backedUp).toBeGreaterThanOrEqual(before);
  });
  it('shows what another tab changed, even when asked in the middle of saving', async () => {
    const s = fake();
    const app = await started(s);
    const mine = app.getState().set({ units: 'kg' });
    await s.write([{ put: { kind: 'savedmeal', id: 'm', updatedAt: 1, data: { id: 'm', name: 'Theirs', foods: [] } } }]);
    await Promise.all([app.getState().refresh(), mine]);
    await app.getState().refresh();
    expect(app.getState().settings.units).toBe('kg');
    expect(app.getState().savedMeals.map((m) => m.name)).toEqual(['Theirs']);
  });
  it('catches up by itself once saving ends', async () => {
    const s = fake();
    const app = await started(s);
    const theirs = s.write([{ put: { kind: 'savedmeal', id: 'm', updatedAt: 1, data: { id: 'm', name: 'Theirs', foods: [] } } }]);
    const mine = app.getState().set({ units: 'kg' });
    // Asked while the change above is still being saved, and never asked again.
    await app.getState().refresh();
    await Promise.all([theirs, mine]);
    expect(app.getState().savedMeals.map((m) => m.name)).toEqual(['Theirs']);
  });
  it('tries again after saved things could not be read', async () => {
    const s = fake();
    const app = await started(s);
    await s.write([{ put: { kind: 'savedmeal', id: 'm', updatedAt: 1, data: { id: 'm', name: 'Theirs', foods: [] } } }]);
    const all = s.all;
    s.all = async () => Promise.reject(new Error('busy'));
    await app.getState().refresh();
    expect(app.getState().savedMeals).toEqual([]);
    s.all = all;
    await app.getState().set({ units: 'kg' });
    expect(app.getState().savedMeals.map((m) => m.name)).toEqual(['Theirs']);
  });
});
