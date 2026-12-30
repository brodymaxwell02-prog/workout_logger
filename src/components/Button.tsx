import { Pressable } from 'react-native';
import { useColors } from '@/theme/colors';
import { Text } from './Text';

type Props = {
  title: string;
  /** Says more than the title for screen readers. Must begin with it. */
  label?: string;
  onPress(): void;
  /** `main` is the one thing to do here, `quiet` is for removing and backing out. */
  look?: 'main' | 'plain' | 'quiet';
  disabled?: boolean;
};

export const Button = ({ title, label, onPress, look = 'plain', disabled }: Props) => {
  const c = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: look === 'main' ? 52 : 48,
        borderRadius: 14,
        paddingHorizontal: 18,
        paddingVertical: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: { main: c.accent, plain: c.raised, quiet: 'transparent' }[look],
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}>
      <Text kind="strong" color={look === 'main' ? 'onAccent' : look === 'quiet' ? 'mute' : 'ink'} style={{ textAlign: 'center' }}>
        {title}
      </Text>
    </Pressable>
  );
};
