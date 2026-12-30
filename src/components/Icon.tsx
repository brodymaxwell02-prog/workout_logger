import { Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '@/theme/colors';

const PATHS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  workouts: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  routines: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  meals: 'M4 3v5a3 3 0 0 0 6 0V3M7 3v18M17 21v-7c-2.2 0-3.2-2-3.2-5s1.4-6 3.2-6z',
  progress: 'M4 20V4M4 20h16M8 15l4-5 3 3 5-7',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  check: 'M5 13l4 4L19 7',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  plus: 'M12 5v14M5 12h14',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4M16 5h4v2a4 4 0 0 1-4 4M12 14v4M8 20h8',
  camera: 'M4 7h3.5L9 4.5h6L16.5 7H20a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
};
export type IconName = keyof typeof PATHS;

/** Decoration only: the text or button around it carries the meaning. */
export const Icon = ({ name, color, size = 23 }: { name: IconName; color: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <Path d={PATHS[name]} fill="none" stroke={color} strokeWidth={name === 'dots' ? 3.5 : 2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

/** A button that is only an icon, with words for screen readers. */
export const IconButton = ({ name, label, onPress, size = 23, disabled }: { name: IconName; label: string; onPress(): void; size?: number; disabled?: boolean }) => {
  const c = useColors();
  return (
    <Pressable role="button" aria-label={label} onPress={onPress} disabled={disabled} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
      <Icon name={name} color={c.mute} size={size} />
    </Pressable>
  );
};
