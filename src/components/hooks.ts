import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { saveFile } from '@/data/files';
import { dayKey } from '@/domain/days';
import { useApp } from '@/state/app';

/** The time, kept up to date while `on`, and right again as soon as the app comes back to the front. */
export const useNow = (every: number, on = true): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, every);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && tick());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [every, on]);
  return now;
};

/** Starts a workout and opens it. If one is already going, says so instead. */
export const useStart = () => {
  const router = useRouter();
  return (from: Parameters<ReturnType<typeof useApp.getState>['startWorkout']>[0]) => {
    const { startWorkout, say } = useApp.getState();
    if (startWorkout(from)) router.push('/workout');
    else say('You already have a workout going.', { title: 'Open it', run: () => router.push('/workout') });
  };
};

/** Hands the person a backup file, and remembers when. Closing the share sheet does not count as one. */
export const useBackup = () => async () => {
  const { backup, say, set } = useApp.getState();
  try {
    // Taken first, so anything logged while the file is being saved still counts as new.
    const now = Date.now();
    if (!(await saveFile(`workout-logger-${dayKey(now)}.json`, await backup()))) return;
    await set({ backedUp: now, remindAfter: null });
    say('Backup file ready.');
  } catch {
    say('The backup file could not be made. Try again.');
  }
};

const kept = new Map<string, unknown>();

/**
 * Something being edited but not saved yet. Swiping back cannot be stopped, so if that happens the changes are
 * kept and the person can return to them. With no `href`, leaving simply drops them.
 */
export const useDraft = <T,>(key: string, first: () => T, href: Href | null) => {
  const router = useRouter();
  const [start] = useState(first);
  const [draft, setDraft] = useState<T>(() => (kept.get(key) as T | undefined) ?? start);
  const dirty = JSON.stringify(draft) !== JSON.stringify(start);
  const live = useRef({ draft, dirty, closed: false });
  live.current = { ...live.current, draft, dirty };
  useEffect(() => {
    kept.delete(key);
    return () => {
      const { draft: left, dirty: changed, closed } = live.current;
      if (closed || !changed || !href) return;
      kept.set(key, left);
      useApp.getState().say('Your changes are not saved yet.', { title: 'Go back', run: () => router.push(href) });
    };
    // Runs once: when the screen opens and when it is left.
  }, []);
  /** Call before leaving on purpose, after saving or choosing to discard. */
  const close = () => {
    live.current.closed = true;
  };
  return { draft, setDraft, dirty, close };
};
