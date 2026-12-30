import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { MiniBar } from '@/components/Rest';
import { Text } from '@/components/Text';
import { useColors } from '@/theme/colors';

const TABS = [
  ['index', '/', 'Home', 'home'],
  ['workouts', '/workouts', 'Workouts', 'workouts'],
  ['routines', '/routines', 'Routines', 'routines'],
  ['meals', '/meals', 'Meals', 'meals'],
  ['progress', '/progress', 'Progress', 'progress'],
  ['profile', '/profile', 'Profile', 'profile'],
] as const;

const TabButton = ({ title, icon, isFocused, ref, href, children: _children, ...rest }: TabTriggerSlotProps & { title: string; icon: IconName }) => {
  const c = useColors();
  return (
    <Pressable
      {...rest}
      // Expo Router and React Native describe the same ref with different types.
      ref={ref as ComponentProps<typeof Pressable>['ref']}
      role="link"
      // On the web this makes a real link, so it works with a keyboard.
      {...{ href, 'aria-current': isFocused ? 'page' : undefined }}
      accessibilityState={{ selected: !!isFocused }}
      style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <Icon name={icon} color={isFocused ? c.accentText : c.mute} />
      {/* Six names only fit at one size. iPhones never make the names of tabs larger either. */}
      <Text kind="small" color={isFocused ? 'accentText' : 'mute'} numberOfLines={1} allowFontScaling={false} style={{ fontSize: 12, lineHeight: 15 }}>
        {title}
      </Text>
    </Pressable>
  );
};

export default function TabLayout() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs style={{ flex: 1 }}>
      <View role="main" style={{ flex: 1 }}>
        {/* Without this a tall page pushes past the tabs instead of scrolling. */}
        <TabSlot style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }} />
        <MiniBar />
      </View>
      <TabList asChild>
        <View
          role="navigation"
          style={{ flexDirection: 'row', backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line, paddingTop: 6, paddingBottom: Math.max(8, bottom) }}>
          {TABS.map(([name, href, title, icon]) => (
            <TabTrigger key={name} name={name} href={href} asChild>
              <TabButton title={title} icon={icon} />
            </TabTrigger>
          ))}
        </View>
      </TabList>
    </Tabs>
  );
}
