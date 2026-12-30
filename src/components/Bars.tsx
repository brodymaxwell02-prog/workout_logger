import { View } from 'react-native';
import { useColors } from '@/theme/colors';
import { Text } from './Text';

/** Names with a bar and a number each, to compare them. */
export const Bars = ({ label, items }: { label: string; items: { name: string; value: number; shown: string; full?: number }[] }) => {
  const c = useColors();
  const most = Math.max(...items.map((x) => x.value), 1e-9);
  return (
    <View role="list" aria-label={label} style={{ gap: 12 }}>
      {items.map((x) => (
        <View key={x.name} role="listitem" style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Text style={{ flex: 1 }}>{x.name}</Text>
            <Text kind="strong">{x.shown}</Text>
          </View>
          <View aria-hidden style={{ height: 8, borderRadius: 4, backgroundColor: c.raised, overflow: 'hidden' }}>
            <View style={{ height: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: c.accent, width: `${Math.min(100, (x.value / (x.full || most)) * 100)}%` }} />
          </View>
        </View>
      ))}
    </View>
  );
};
