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
    let pending = 0;
    let failed = false;
    const opened = (): Store => {
      if (!store) throw new Error('Storage is not open');
      return store;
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
        pending++;
        try {
          // Goes to storage straight away, so closing the app right after a tap does not lose it.
          await opened().write([{ put: settingsRec(settings) }]);
          saved = settings;
        } catch {
          failed = true;
          get().say('That did not save. Try again.');
        }
        // Only once every quick change has finished is it clear what was really saved.
        if (--pending === 0 && failed) {
          failed = false;
          set({ settings: saved });
        }
      },
      say: (text) => set({ toast: { text } }),
      clearToast: () => set({ toast: null }),
      backup: async () => makeBackup(await opened().all(), new Date()),
      async restore(text) {
        const file = readBackup(text);
        if (!file.ok) return file.why;
        try {
          await opened().write([{ clear: true }, ...file.recs.map((put) => ({ put }))]);
          await load(opened());
          return null;
        } catch {
          return 'That did not save, so nothing was changed.';
        }
      },
      async wipe() {
        try {
          await opened().write([{ clear: true }]);
          await load(opened());
          return true;
        } catch {
          return false;
        }
      },
    };
  });

export const useApp = makeApp();
