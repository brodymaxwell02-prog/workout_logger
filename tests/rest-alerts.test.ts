import { beforeEach, describe, expect, it, vi } from 'vitest';
import { restAlerts, type AlertState } from '@/data/rest-alerts';

const START = new Date('2026-12-30T18:00:00').getTime();

const phone = (state: AlertState, answer: AlertState = 'on') => {
  const p = {
    planned: null as number | null,
    asked: 0,
    now: state,
    wait: Promise.resolve(),
    state: async () => p.now,
    ask: async () => {
      p.asked++;
      await p.wait;
      p.now = answer;
    },
    plan: async (end: number) => void (p.planned = end),
    cancel: vi.fn(async () => void (p.planned = null)),
  };
  return p;
};

beforeEach(() => void vi.useFakeTimers({ now: START, toFake: ['Date'] }));

describe('rest alerts', () => {
  it('plans one for the end of the rest, and moves it when the rest changes', async () => {
    const p = phone('on');
    const set = restAlerts(p);
    await set(START + 90_000);
    expect(p.planned).toBe(START + 90_000);
    await set(START + 105_000);
    expect(p.planned).toBe(START + 105_000);
  });
  it('takes it back when the rest is skipped or the workout ends', async () => {
    const p = phone('on');
    const set = restAlerts(p);
    await set(START + 90_000);
    await set(null);
    expect(p.planned).toBeNull();
  });
  it('asks once, when the first rest starts', async () => {
    const p = phone('ask');
    const set = restAlerts(p);
    await set(null);
    expect(p.asked).toBe(0);
    await set(START + 90_000);
    await set(START + 200_000);
    expect(p.asked).toBe(1);
    expect(p.planned).toBe(START + 200_000);
  });
  it('plans nothing after a no, and does not ask again', async () => {
    const p = phone('ask', 'off');
    const set = restAlerts(p);
    await set(START + 90_000);
    await set(START + 200_000);
    expect(p.asked).toBe(1);
    expect(p.planned).toBeNull();
  });
  it('plans nothing when the rest was skipped while the question was open', async () => {
    const p = phone('ask');
    let answered = () => {};
    p.wait = new Promise((r) => (answered = r));
    const set = restAlerts(p);
    const first = set(START + 90_000);
    await vi.waitFor(() => expect(p.asked).toBe(1));
    const second = set(null);
    answered();
    await Promise.all([first, second]);
    expect(p.planned).toBeNull();
  });
  it('plans nothing for a rest that is already over', async () => {
    const p = phone('on');
    await restAlerts(p)(START - 1);
    expect(p.planned).toBeNull();
  });
  it('leaves an alert alone once its time has come, so it is not taken back as it appears', async () => {
    const p = phone('on');
    const set = restAlerts(p);
    await set(START + 90_000);
    p.cancel.mockClear();
    vi.setSystemTime(START + 90_000);
    await set(null);
    expect(p.cancel).not.toHaveBeenCalled();
  });
  it('takes back one planned before the app was closed', async () => {
    const p = phone('on');
    await restAlerts(p)(null);
    expect(p.cancel).toHaveBeenCalled();
  });
  it('carries on after the phone fails once', async () => {
    const p = phone('on');
    p.cancel.mockRejectedValueOnce(new Error('no'));
    const set = restAlerts(p);
    await set(START + 60_000);
    await set(START + 90_000);
    expect(p.planned).toBe(START + 90_000);
  });
});
