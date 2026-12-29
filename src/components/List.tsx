import { Link, type Href } from 'expo-router';
import { Children, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useColors } from '@/theme/colors';
import { Icon } from './Icon';
import { Text } from './Text';

export const Card = ({ children, gap = 12 }: { children: ReactNode; gap?: number }) => {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 18, padding: 16, gap }}>
      {children}
    </View>
  );
};

/** Rows in one card, with a line between them. */
export const List = ({ children }: { children: ReactNode }) => {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16 }}>
      {Children.toArray(children).map((row, i) => (
        <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderColor: c.line }}>
          {row}
        </View>
      ))}
    </View>
  );
};

const ROW = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 } as const;

export const Row = ({ title, note, children }: { title: string; note?: string; children?: ReactNode }) => (
  <View style={[ROW, { flexWrap: 'wrap' }]}>
    <View style={{ flexGrow: 1, flexShrink: 1 }}>
      <Text>{title}</Text>
      {note ? <Text kind="small" color="mute">{note}</Text> : null}
    </View>
    {children}
  </View>
);

type RowPress = { title: string; note?: string } & ({ onPress(): void; href?: undefined } | { href: Href; onPress?: undefined });

/** A row that does something, or goes somewhere when it has an `href`. */
export const RowButton = ({ title, note, onPress, href }: RowPress) => {
  const c = useColors();
  const row = (
    <Pressable role={href ? 'link' : 'button'} onPress={onPress}>
      {({ pressed }) => (
        // The layout is in here because Link replaces the style of whatever it wraps.
        <View style={[ROW, { opacity: pressed ? 0.7 : 1 }]}>
          <View style={{ flex: 1 }}>
            <Text>{title}</Text>
            {note ? <Text kind="small" color="mute">{note}</Text> : null}
          </View>
          <Icon name="right" color={c.mute} />
        </View>
      )}
    </Pressable>
  );
  return href ? <Link href={href} asChild>{row}</Link> : row;
};
