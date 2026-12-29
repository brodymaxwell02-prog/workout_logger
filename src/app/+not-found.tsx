import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';

export default function NotFound() {
  const router = useRouter();
  return (
    <View role="main" style={{ flex: 1 }}>
      <Screen title="Page not found">
        <Text>That page does not exist.</Text>
        <Button title="Go to Home" look="main" onPress={() => router.replace('/')} />
      </Screen>
    </View>
  );
}
