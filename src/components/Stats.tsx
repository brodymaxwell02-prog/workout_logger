import { View } from 'react-native';
import { useColors } from '@/theme/colors';
import { Text } from './Text';

/** A few numbers side by side. */
export const Stats = ({ items }: { items: (readonly [value: string, label: string])[] }) => {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.raised, borderRadius: 14, paddingVertical: 12 }}>
      {items.map(([value, label], i) => (
        <View key={label} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 6, borderLeftWidth: i ? 1 : 0, borderColor: c.line }}>
          <Text kind="heading">{value}</Text>
          <Text kind="small" color="mute" style={{ textAlign: 'center' }}>{label}</Text>
        </View>
      ))}
    </View>
  );
};
