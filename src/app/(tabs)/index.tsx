import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Image, Pressable, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { BackupCard } from '@/components/BackupCard';
import { Button } from '@/components/Button';
import { useStart } from '@/components/hooks';
import { InstallCard } from '@/components/InstallCard';
import { Card, List } from '@/components/List';
import { RecordRow } from '@/components/Records';
import { Screen } from '@/components/Screen';
import { Stats } from '@/components/Stats';
import { Text } from '@/components/Text';
import { WorkoutRows } from '@/components/WorkoutRows';
import { insights } from '@/domain/bests';
import { lifted, namesOf } from '@/domain/format';
import { nextRoutine } from '@/domain/routines';
import { streak, thisWeek, volumeKg } from '@/domain/stats';
import { weekOf } from '@/domain/week';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import barbell from '../../../assets/gear/barbell.webp';

/** The next thing to do: carry on, start the next routine, or start empty. */
const Hero = () => {
  const router = useRouter();
  const start = useStart();
  const { active, routines, settings, workouts, library } = useApp();
  const next = nextRoutine(routines, settings.split, workouts);
  const [over, title, text] = active
    ? ['Going now', active.name, active.exercises.length ? namesOf(active) : 'No exercises yet']
    : next
      ? [`Next in ${settings.split}`, next.name, next.exercises.map((x) => library.get(x.exercise, x.name).name).join(', ')]
      : ['Ready when you are', 'Start a workout', 'Add exercises as you go.'];
  return (
    <View style={{ borderRadius: 24, overflow: 'hidden', padding: 20 }}>
      {/* Held by all four edges, because on iPhones 100% leaves out the padding. */}
      <View aria-hidden style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="hero" x1="0" y1="0" x2="0.4" y2="1">
              <Stop offset="0" stopColor="#4a1416" />
              <Stop offset="0.65" stopColor="#1a0f10" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#hero)" />
        </Svg>
      </View>
      <Text kind="small" style={{ color: '#dcbdbb' }}>{over}</Text>
      <Text kind="heading" heading style={{ color: '#f3f5f1', fontFamily: 'ArchivoTitle', fontSize: 28, lineHeight: 32, marginTop: 2 }}>{title}</Text>
      <Text style={{ color: '#dcbdbb', marginTop: 8 }}>{text}</Text>
      <Image source={barbell} alt="" resizeMode="contain" style={{ width: '72%', height: 'auto', aspectRatio: 940 / 518, marginVertical: 12, alignSelf: 'center' }} />
      {active ? (
        <Button title="Resume workout" look="main" onPress={() => router.push('/workout')} />
      ) : (
        <>
          <Button title={next ? `Start ${next.name}` : 'Start an empty workout'} look="main" onPress={() => start(next && { routine: next })} />
          {next ? (
            <Pressable role="button" onPress={() => start(null)} style={{ minHeight: 44, marginTop: 6, marginBottom: -10, alignItems: 'center', justifyContent: 'center' }}>
              <Text kind="strong" style={{ color: '#f3f5f1' }}>Start an empty workout</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
};

const Week = ({ today }: { today: Date }) => {
  const c = useColors();
  const { weekStart: start, units } = useApp((s) => s.settings);
  const workouts = useApp((s) => s.workouts);
  const days = new Set(workouts.map((w) => new Date(w.start).toDateString()));
  const week = thisWeek(workouts, today.getTime(), start);
  const weeks = streak(workouts, today.getTime(), start);
  return (
    <Card>
      <Text kind="heading" heading>This week</Text>
      <View style={{ flexDirection: 'row' }}>
        {weekOf(today, start).map((d) => {
          const now = d.toDateString() === today.toDateString();
          const did = days.has(d.toDateString());
          return (
            <View key={d.getTime()} style={{ flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 2 }}>
              <Text kind="small" color="mute">{d.toLocaleDateString('en-US', { weekday: 'narrow' })}</Text>
              <View
                role="img"
                aria-label={`${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${now ? ', today' : ''}${did ? ', trained' : ''}`}
                style={{ width: '100%', maxWidth: 38, aspectRatio: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: did ? c.accent : c.raised, borderWidth: 2, borderColor: now ? c.ink : 'transparent' }}>
                <Text kind="strong" color={did ? 'onAccent' : now ? 'ink' : 'mute'} style={{ fontSize: 15 }}>{d.getDate()}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <Stats
        items={[
          [String(week.length), week.length === 1 ? 'workout' : 'workouts'],
          [String(weeks), weeks === 1 ? 'week in a row' : 'weeks in a row'],
          [lifted(week.reduce((n, w) => n + volumeKg(w), 0), units), `${units} lifted`],
        ]}
      />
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
  const workouts = useApp((s) => s.workouts);
  const whole = useApp((s) => s.settings.name);
  // A long name would push everything down, so only its first word is used.
  const name = whole.length > 14 ? whole.split(/\s+/)[0]!.slice(0, 14) : whole;
  const { hits } = insights(workouts);
  const record = hits.get(workouts.find((w) => hits.has(w.id))?.id ?? '')?.[0];
  const h = now.getHours();
  return (
    <Screen
      title={`Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${name ? `, ${name}` : ''}`}
      before={
        <Text color="mute" style={{ marginBottom: -20 }}>
          {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </Text>
      }>
      <InstallCard />
      <Hero />
      <BackupCard now={now.getTime()} />
      <Week today={now} />
      {record ? (
        <View style={{ gap: 12 }}>
          <Text kind="heading" heading>Latest record</Text>
          <List><RecordRow hit={record} href="/records" /></List>
        </View>
      ) : null}
      {workouts.length ? (
        <View style={{ gap: 12 }}>
          <Text kind="heading" heading>Recent workouts</Text>
          <WorkoutRows workouts={workouts.slice(0, 3)} />
        </View>
      ) : null}
    </Screen>
  );
}
