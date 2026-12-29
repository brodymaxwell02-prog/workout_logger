import Svg, { Path } from 'react-native-svg';

const PATHS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  workouts: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  routines: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  meals: 'M4 3v5a3 3 0 0 0 6 0V3M7 3v18M17 21v-7c-2.2 0-3.2-2-3.2-5s1.4-6 3.2-6z',
  progress: 'M4 20V4M4 20h16M8 15l4-5 3 3 5-7',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
};
export type IconName = keyof typeof PATHS;

/** Decoration only: the text or button around it carries the meaning. */
export const Icon = ({ name, color, size = 23 }: { name: IconName; color: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <Path d={PATHS[name]} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
