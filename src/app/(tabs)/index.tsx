import { useEffect, useState } from 'react';
import { AppState, Image, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { InstallCard } from '@/components/InstallCard';
import { Card } from '@/components/List';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { weekOf } from '@/domain/week';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import barbell from '../../../assets/gear/barbell.webp';

const Hero = () => (
  <View style={{ borderRadius: 24, overflow: 'hidden', padding: 20 }}>
    <Svg style={{ position: 'absolute', top: 0, left: 0 }} width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
      <Defs>
        <LinearGradient id="hero" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#4a1416" />
          <Stop offset="0.65" stopColor="#1a0f10" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#hero)" />
    </Svg>
    <Text kind="heading" heading style={{ color: '#f3f5f1', fontFamily: 'ArchivoTitle', fontSize: 28, lineHeight: 32 }}>Workout logging is next</Text>
    <Text style={{ color: '#dcbdbb', marginTop: 8 }}>
      This first version sets up the app and keeps what you save safe on your phone.
    </Text>
    <Image source={barbell} alt="" resizeMode="contain" style={{ width: '100%', height: 'auto', aspectRatio: 940 / 518, marginTop: 20 }} />
  </View>
);

const Week = ({ today }: { today: Date }) => {
  const c = useColors();
  const start = useApp((s) => s.settings.weekStart);
  return (
    <Card>
      <Text kind="heading" heading>This week</Text>
      <View style={{ flexDirection: 'row' }}>
        {weekOf(today, start).map((d) => {
          const now = d.toDateString() === today.toDateString();
          return (
            <View key={d.getTime()} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <Text kind="small" color="mute">{d.toLocaleDateString('en-US', { weekday: 'narrow' })}</Text>
              <View
                style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: c.raised, borderWidth: 2, borderColor: now ? c.ink : 'transparent' }}>
                <Text kind="strong" color={now ? 'ink' : 'mute'} style={{ fontSize: 15 }}>{d.getDate()}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
};

export default function Home() {
  const [now, setNow] = useState(() => new Date());
  // The app can stay open for days, so check the date each time it comes back to the front.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setNow(new Date()));
    return () => sub.remove();
  }, []);
  const h = now.getHours();
  return (
    <Screen
      title={`Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}`}
      before={
        <Text color="mute" style={{ marginBottom: -20 }}>
          {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </Text>
      }>
      <InstallCard />
      <Hero />
      <Week today={now} />
    </Screen>
  );
}
