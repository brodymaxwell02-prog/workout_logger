import { describe, expect, it } from 'vitest';
import type { Op, Store } from '@/data/store';
import { makeBackup } from '@/domain/backup';
import type { Rec } from '@/domain/records';
import { DEFAULTS } from '@/domain/settings';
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
    expect(await app.getState().restore('junk')).toBe('That is not a Workout Logger backup file.');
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
