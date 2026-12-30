import { addDays, fromKey } from './days';
import type { Meals } from './meals';
import type { Settings } from './settings';
import type { Workout } from './workout';

const DAY = 864e5;
/** How long "Not now" lasts. */
export const SNOOZE = 7 * DAY;

/** Whether to ask for a backup: enough time has passed, and something was logged since the last one. */
export const backupDue = ({ remind, backedUp, remindAfter }: Settings, workouts: Workout[], meals: Meals, now: number): boolean => {
  if (remind === 'off') return false;
  // A date more than a day further ahead than it could be comes from a clock that was wrong, so it does not count.
  // Within the day it does, because `now` can be from when the screen was opened.
  if (remindAfter && remindAfter > now && remindAfter <= now + SNOOZE + DAY) return false;
  const last = backedUp && backedUp <= now + DAY ? backedUp : 0;
  // A meal only has a day, so it counts as logged at the end of it.
  const eaten = Object.values(meals).filter((m) => fromKey(m.day).getTime() <= now).map((m) => Math.min(now, fromKey(addDays(m.day, 1)).getTime()));
  const logged = [...workouts.map((w) => w.end ?? w.start).filter((t) => t <= now), ...eaten];
  const first = logged.reduce((a, b) => Math.min(a, b), Infinity);
  return now - (last || first) >= Number(remind) * DAY && logged.some((t) => t > last);
};
