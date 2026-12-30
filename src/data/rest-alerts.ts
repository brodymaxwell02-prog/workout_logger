/** `none` means this version of the app cannot alert anyone. */
export type AlertState = 'on' | 'off' | 'ask' | 'none';

/** What the phone has to be able to do. */
type Phone = {
  state(): Promise<AlertState>;
  ask(): Promise<void>;
  plan(end: number): Promise<void>;
  cancel(): Promise<void>;
};

/**
 * Keeps at most one alert planned, for when the current rest ends. Changes that come quickly after each other, or
 * while the phone is still asking for permission, are followed up one at a time, and the last one wins.
 */
export const restAlerts = (phone: Phone) => {
  let wanted: number | null = null;
  let planned: number | null = null;
  let working: Promise<void> | undefined;

  const follow = async (end: number | null) => {
    // An alert whose time has come may be appearing right now, so it is not taken back.
    if (planned === null || planned > Date.now()) await phone.cancel();
    planned = null;
    if (end === null || end <= Date.now()) return;
    if ((await phone.state()) === 'ask') await phone.ask();
    if ((await phone.state()) !== 'on' || wanted !== end || end <= Date.now()) return;
    await phone.plan(end);
    planned = end;
  };
  const work = async () => {
    for (;;) {
      const end = wanted;
      // The rest timer in the app works without alerts, so a phone that refuses one is no reason to stop.
      await follow(end).catch(() => {});
      if (wanted === end) break;
    }
    working = undefined;
  };
  return (end: number | null): Promise<void> => {
    wanted = end;
    return (working ??= work());
  };
};
