import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Appearance, AppState, Platform, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { RestWatch } from '@/components/Rest';
import { Text } from '@/components/Text';
import { Toast } from '@/components/Toast';
import { clearLeftovers } from '@/data/leftovers';
import { onOtherTab } from '@/data/tabs';
import { rememberLook, startOffline } from '@/data/web-app';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import { FONTS } from '@/theme/fonts';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Keeps scrolling text out from under the clock. Home screen apps always get white clock text, so it stays dark there. */
const ClockBar = () => {
  const c = useColors();
  const { top } = useSafeAreaInsets();
  return <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: Platform.OS === 'web' ? '#0b0c0d' : c.bg }} />;
};

const Blocked = () => {
  const start = useApp((s) => s.start);
  return (
    <View role="main" style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
      <Text kind="title" heading>The app cannot save on this device</Text>
      <Text>
        {Platform.OS === 'web'
          ? 'Private browsing or a full phone can cause this. Open the app in a normal tab or from your home screen, or free up some space.'
          : 'This can happen when the phone is full. Free up some space, then try again.'}
      </Text>
      <Button title="Try again" look="main" onPress={() => start()} />
    </View>
  );
};

export default function RootLayout() {
  const c = useColors();
  const look = useApp((s) => s.settings.look);
  const status = useApp((s) => s.status);
  const start = useApp((s) => s.start);
  const [fontsLoaded, fontsFailed] = useFonts(FONTS);
  const shown = status !== 'loading' && (fontsLoaded || !!fontsFailed);

  useEffect(() => {
    void start();
    startOffline();
  }, [start]);
  // Another tab may change something at any time, also while this one is in the background.
  useEffect(() => {
    const refresh = () => void useApp.getState().refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    const stop = onOtherTab(refresh);
    return () => {
      sub.remove();
      stop();
    };
  }, []);
  useEffect(() => {
    if (shown) SplashScreen.hideAsync().catch(() => {});
  }, [shown]);
  useEffect(clearLeftovers, []);
  useEffect(() => {
    // Without this, an iPhone goes by its own light or dark setting for the clock, the keyboard and its own panels.
    if (Platform.OS !== 'web') Appearance.setColorScheme(look);
  }, [look]);
  useEffect(() => {
    // Until the settings are read, the page itself already shows the right look.
    if (Platform.OS !== 'web' || status === 'loading') return;
    rememberLook(look);
    document.documentElement.style.colorScheme = look;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', c.bg);
  }, [c.bg, look, status]);

  return (
    <SafeAreaProvider>
      <StatusBar style={look === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: shown ? c.bg : 'transparent', alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 560 }}>
          {!shown ? null : status === 'blocked' ? (
            <Blocked />
          ) : (
            <ThemeProvider value={{ ...DarkTheme, dark: look === 'dark', colors: { ...DarkTheme.colors, background: c.bg, card: c.card, text: c.ink, border: c.line, primary: c.accent } }}>
              <Stack screenOptions={{ headerShown: false, statusBarStyle: look === 'dark' ? 'light' : 'dark' }} />
            </ThemeProvider>
          )}
          <RestWatch />
          <Toast />
        </View>
        <ClockBar />
      </View>
    </SafeAreaProvider>
  );
}
