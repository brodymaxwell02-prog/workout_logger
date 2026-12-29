import { Pressable, View } from 'react-native';
import { useColors } from '@/theme/colors';
import { Text } from './Text';

type Props<T extends string> = {
  label: string;
  value: T;
  options: readonly (readonly [value: T, title: string])[];
  onChange(value: T): void;
};

export const Segmented = <T extends string>({ label, value, options, onChange }: Props<T>) => {
  const c = useColors();
  return (
    <View role="group" aria-label={label} style={{ flexDirection: 'row', backgroundColor: c.raised, borderRadius: 12, padding: 3 }}>
      {options.map(([v, title]) => {
        const on = v === value;
        return (
          <Pressable
            key={v}
            role="button"
            // The web needs the first of these and iPhones the second.
            {...{ 'aria-pressed': on }}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(v)}
            style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 13, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : 'transparent' }}>
            <Text kind="strong" color={on ? 'onAccent' : 'ink'}>{title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};
