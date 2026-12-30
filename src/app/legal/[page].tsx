import { useLocalSearchParams } from 'expo-router';
import { Platform, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Licenses } from '@/components/Licenses';
import { pages } from '@/content/legal';
import NotFound from '../+not-found';

const PAGES = pages(Platform.OS !== 'web');

export const generateStaticParams = () => PAGES.map((p) => ({ page: p.slug }));

export default function Legal() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const doc = PAGES.find((p) => p.slug === page);
  if (!doc) return <NotFound />;
  return (
    <Screen title={doc.title} back="/profile">
      <Text>{doc.intro}</Text>
      {doc.parts.map(([title, text]) => (
        <View key={title} style={{ gap: 4 }}>
          <Text kind="heading" heading>{title}</Text>
          <Text color="mute">{text}</Text>
        </View>
      ))}
      {page === 'credits' ? <Licenses /> : null}
    </Screen>
  );
}
