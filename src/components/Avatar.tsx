import { Image, View } from 'react-native';
import { useColors } from '@/theme/colors';
import { Icon } from './Icon';
import { Text } from './Text';

/** The person's photo, or the first letter of their name, or an empty outline. */
export const Avatar = ({ name, photo, size }: { name: string; photo: string | null | undefined; size: number }) => {
  const c = useColors();
  const letter = [...name.trim()][0]?.toUpperCase();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (photo) return <Image source={{ uri: photo }} aria-label="Your photo" resizeMode="cover" style={shape} />;
  return (
    <View aria-hidden style={{ ...shape, alignItems: 'center', justifyContent: 'center', backgroundColor: c.raised }}>
      {letter ? <Text kind="heading" style={{ fontSize: size * 0.42, lineHeight: size * 0.54 }}>{letter}</Text> : <Icon name="profile" color={c.mute} size={size * 0.5} />}
    </View>
  );
};
