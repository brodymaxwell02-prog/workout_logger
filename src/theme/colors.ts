import { useApp } from '@/state/app';

const dark = {
  bg: '#0b0c0d',
  card: '#17191b',
  raised: '#23272a',
  line: '#2c3134',
  ink: '#f3f5f1',
  mute: '#a0a8a2',
  accent: '#e0211f',
  onAccent: '#ffffff',
  accentText: '#ff6b66',
  /** Behind a set that is checked. */
  done: '#2a1719',
};
export type Colors = typeof dark;

export const COLORS: Record<'dark' | 'light', Colors> = {
  dark,
  light: {
    bg: '#f2f3f0',
    card: '#ffffff',
    raised: '#e6e9e3',
    line: '#d6dad2',
    ink: '#131512',
    mute: '#565e55',
    accent: '#d51b1b',
    onAccent: '#ffffff',
    accentText: '#b01217',
    done: '#fbe9e8',
  },
};

export const useColors = (): Colors => COLORS[useApp((s) => s.settings.look)];
