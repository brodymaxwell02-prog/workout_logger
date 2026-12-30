import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme/colors';
import { Icon } from './Icon';
import { Text } from './Text';

export const useTitle = (title: string) =>
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') document.title = `${title} | MainLift`;
    }, [title]),
  );

/** Goes back, or to `home` when this screen was opened by its own address. */
export const useBack = (home: Href) => {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(home));
};

/** For every list with something to type in: makes room for the keyboard, and dragging puts it away. */
export const KEYBOARD = { keyboardShouldPersistTaps: 'handled', keyboardDismissMode: Platform.OS === 'web' ? 'none' : 'interactive', automaticallyAdjustKeyboardInsets: true } as const;

/** For a tap that shows something at the bottom, where the keyboard would cover it. In a browser, the place you were typing is kept. */
export const hideKeys = () => {
  if (Platform.OS !== 'web') Keyboard.dismiss();
};

type Props = {
  title: string;
  before?: ReactNode;
  children: ReactNode;
  /** For screens on top of the tabs: where Back leads when there is nothing to go back to. */
  back?: Href;
  /** Runs instead of going back, for screens that ask first. */
  onBack?(): void;
  /** Stays at the bottom while the rest scrolls. */
  footer?: ReactNode;
};

export const Screen = ({ title, before, children, back, onBack, footer }: Props) => {
  const c = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const goBack = useBack(back ?? '/');
  useTitle(title);
  const body = (
    <ScrollView
      style={{ flex: 1 }}
      {...KEYBOARD}
      // Lets people scroll with the arrow keys even when nothing on the screen can be tapped.
      tabIndex={0}
      contentContainerStyle={{ paddingTop: top + (back ? 8 : 22), paddingHorizontal: 16, paddingBottom: 28, gap: 22 }}>
      {back ? (
        <Pressable
          role="button"
          onPress={onBack ?? goBack}
          style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, minHeight: 44, paddingRight: 12, marginBottom: -10 }}>
          <Icon name="left" color={c.accentText} />
          <Text kind="strong" color="accentText">Back</Text>
        </Pressable>
      ) : null}
      {before}
      <Text kind="title" heading>{title}</Text>
      {children}
    </ScrollView>
  );
  if (!back) return body;
  return (
    <View role="main" style={{ flex: 1 }}>
      {body}
      {footer ? (
        <View style={{ padding: 12, paddingBottom: Math.max(12, bottom), backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line, gap: 8 }}>{footer}</View>
      ) : null}
    </View>
  );
};
