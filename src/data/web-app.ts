import { useEffect, useState } from 'react';

const BASE = process.env.EXPO_BASE_URL ?? '';

/** How to install the app from this browser, or null when it is already installed. */
export const howToInstall = (): string | null => {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone || matchMedia('(display-mode: standalone)').matches) return null;
  const iPhone = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  return iPhone
    ? 'Tap the Share button, then Add to Home Screen. Open the app from there.'
    : 'Open your browser menu, then choose Install or Add to Home screen. Open the app from there.';
};

/** Notes the look where the page can read it before the app has loaded, so it never flashes the wrong one. */
export const rememberLook = (look: 'dark' | 'light') => {
  document.documentElement.dataset.look = look;
  try {
    // Dark is what an empty phone shows, so there is nothing to keep for it.
    if (look === 'light') localStorage.setItem('workout-logger-look', look);
    else localStorage.removeItem('workout-logger-look');
  } catch {
    // Without it the page only opens dark for a moment.
  }
};

let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const found = (worker: ServiceWorker | null) => {
  waiting = worker;
  listeners.forEach((f) => f());
};

/** Saves the app for offline use and watches for new versions. */
export const startOffline = () => {
  if (__DEV__ || !('serviceWorker' in navigator)) return;
  // Once the person taps Update, every open tab moves to the new version together.
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) location.reload();
    controlled = true;
  });
  navigator.serviceWorker
    .register(`${BASE}/sw.js`, { scope: `${BASE}/` })
    .then((reg) => {
      const check = () => {
        // A first install has nothing to replace, so it is not an update.
        if (reg.waiting && navigator.serviceWorker.controller) found(reg.waiting);
      };
      check();
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check));
      // The home screen app can stay open for days, so look again whenever it is opened.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {});
};

/** A new version waits here until the person taps Update, so it never interrupts a workout. */
export const useUpdate = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const read = () => setReady(waiting !== null);
    read();
    listeners.add(read);
    return () => void listeners.delete(read);
  }, []);
  return {
    ready,
    apply: () => {
      waiting?.postMessage('update');
    },
  };
};
