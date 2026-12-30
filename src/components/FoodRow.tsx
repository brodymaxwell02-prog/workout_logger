import { Pressable, View } from 'react-native';
import { useColors } from '@/theme/colors';
import { IconButton } from './Icon';
import { Text } from './Text';

type Props = { name: string; note: string; calories: string; onPress(): void; onAdd?(): void };

/** A food or a saved meal. Tapping it shows the details, and the plus adds it right away. */
export const FoodRow = ({ name, note, calories, onPress, onAdd }: Props) => {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: c.line, marginRight: onAdd ? -10 : 0 }}>
      <Pressable role="button" onPress={onPress} style={{ flex: 1, minHeight: 60, paddingVertical: 8, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text>{name}</Text>
            <Text kind="small" color="mute">{note}</Text>
          </View>
          <Text kind="strong" aria-label={`${calories} calories`}>{calories}</Text>
        </View>
      </Pressable>
      {onAdd ? <IconButton name="plus" label={`Add ${name}`} onPress={onAdd} /> : null}
    </View>
  );
};
