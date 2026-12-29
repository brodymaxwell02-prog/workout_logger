import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Platform, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';

export const Screen = ({ title, before, children }: { title: string; before?: ReactNode; children: ReactNode }) => {
  const { top } = useSafeAreaInsets();
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') document.title = `${title} | Workout Logger`;
    }, [title]),
  );
  return (
    <ScrollView
      style={{ flex: 1 }}
      // Lets people scroll with the arrow keys even when nothing on the screen can be tapped.
      tabIndex={0}
      contentContainerStyle={{ paddingTop: top + 22, paddingHorizontal: 16, paddingBottom: 28, gap: 22 }}>
      {before}
      <Text kind="title" heading>{title}</Text>
      {children}
    </ScrollView>
  );
};
