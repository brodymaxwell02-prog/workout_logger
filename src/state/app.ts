import { create } from 'zustand';
import { openStore } from '@/data/open';
import type { Store } from '@/data/store';
import { makeBackup, readBackup } from '@/domain/backup';
import type { Rec } from '@/domain/records';
import { DEFAULTS, readSettings, type Settings } from '@/domain/settings';

type App = {
  /** `blocked` means the phone will not let the app save, so nothing else is shown. */
  status: 'loading' | 'ready' | 'blocked';
  settings: Settings;
  toast: { text: string } | null;
  start(open?: () => Promise<Store>): Promise<void>;
  set(patch: Partial<Settings>): Promise<void>;
  say(text: string): void;
  clearToast(): void;
  backup(): Promise<string>;
  /** Replaces everything with a backup. Gives back the reason if it could not. */
  restore(text: string): Promise<string | null>;
  /** Deletes everything. Gives back false if it could not. */
  wipe(): Promise<boolean>;
};

const settingsRec = (data: Settings): Rec => ({ kind: 'settings', id: 'main', updatedAt: Date.now(), data });

export const makeApp = () =>
  create<App>()((set, get) => {
    let store: Store | undefined;
    let saved: Settings = DEFAULTS;
    // Saves run one at a time, in the order they were asked for.
    let queue: Promise<unknown> = Promise.resolve();
    const inTurn = <T>(job: (s: Store) => Promise<T>): Promise<T> => {
      const next = queue.then(() => {
        if (!store) throw new Error('Storage is not open');
        return job(store);
      });
      queue = next.catch(() => {});
      return next;
    };
    const load = async (s: Store) => {
      saved = readSettings((await s.get('settings', 'main'))?.data);
      set({ settings: saved });
    };

    return {
      status: 'loading',
      settings: DEFAULTS,
      toast: null,
      async start(open = openStore) {
        try {
          store = await open();
          await load(store);
          set({ status: 'ready' });
        } catch {
          set({ status: 'blocked' });
        }
      },
      async set(patch) {
        const settings = readSettings({ ...get().settings, ...patch });
        set({ settings });
        await inTurn(async (s) => {
          await s.write([{ put: settingsRec(settings) }]);
          saved = settings;
        }).catch(() => {
          set({ settings: saved });
          get().say('That did not save. Try again.');
        });
      },
      say: (text) => set({ toast: { text } }),
      clearToast: () => set({ toast: null }),
      backup: () => inTurn(async (s) => makeBackup(await s.all(), new Date())),
      async restore(text) {
        const file = readBackup(text);
        if (!file.ok) return file.why;
        try {
          await inTurn(async (s) => {
            await s.write([{ clear: true }, ...file.recs.map((put) => ({ put }))]);
            await load(s);
          });
          return null;
        } catch {
          return 'That did not save, so nothing was changed.';
        }
      },
      async wipe() {
        try {
          await inTurn(async (s) => {
            await s.write([{ clear: true }]);
            await load(s);
          });
          return true;
        } catch {
          return false;
        }
      },
    };
  });

export const useApp = makeApp();
