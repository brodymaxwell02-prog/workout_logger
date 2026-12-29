import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { PAGES } from '@/content/legal';
import { useColors } from '@/theme/colors';
import NotFound from '../+not-found';

export const generateStaticParams = () => PAGES.map((p) => ({ page: p.slug }));

export default function Legal() {
  const c = useColors();
  const router = useRouter();
  const { page } = useLocalSearchParams<{ page: string }>();
  const doc = PAGES.find((p) => p.slug === page);
  if (!doc) return <NotFound />;
  return (
    <View role="main" style={{ flex: 1 }}>
      <Screen
        title={doc.title}
        before={
          <Pressable
            role="button"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
            style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, minHeight: 44, paddingRight: 12, marginVertical: -10 }}>
            <Icon name="left" color={c.accentText} />
            <Text kind="strong" color="accentText">Profile</Text>
          </Pressable>
        }>
        <Text>{doc.intro}</Text>
        {doc.parts.map(([title, text]) => (
          <View key={title} style={{ gap: 4 }}>
            <Text kind="heading" heading>{title}</Text>
            <Text color="mute">{text}</Text>
          </View>
        ))}
      </Screen>
    </View>
  );
}
