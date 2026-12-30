import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Button } from '@/components/Button';
import { Calendar, NARROW } from '@/components/Calendar';
import { useNow, useStart } from '@/components/hooks';
import { Screen } from '@/components/Screen';
import { Menu } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { WorkoutRows } from '@/components/WorkoutRows';
import { dayKey, fromKey } from '@/domain/days';
import { dayText } from '@/domain/format';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';

const PAGE = 20;

export default function Workouts() {
  const router = useRouter();
  const start = useStart();
  const workouts = useApp((s) => s.workouts);
  const going = useApp((s) => !!s.active);
  const [shown, setShown] = useState(PAGE);
  const c = useColors();
  const narrow = useWindowDimensions().width < NARROW;
  const now = useNow(60_000);
  // Set while choosing between several workouts on one day.
  const [day, setDay] = useState<string | null>(null);
  const trained = useMemo(() => new Set(workouts.map((w) => dayKey(w.start))), [workouts]);
  const onThat = (key: string | null) => workouts.filter((w) => dayKey(w.start) === key);
  const open = (id: string) => router.push({ pathname: '/history', params: { id } });
  const openDay = (key: string) => {
    const [first, more] = onThat(key);
    if (more) setDay(key);
    else if (first) open(first.id);
  };
  return (
    <Screen title="Workouts">
      <View style={{ gap: 8 }}>
        {going ? (
          <Button title="Resume workout" look="main" onPress={() => router.push('/workout')} />
        ) : (
          <>
            <Button title="Start an empty workout" look="main" onPress={() => start(null)} />
            <Button title="Pick a routine" onPress={() => router.navigate('/routines')} />
          </>
        )}
      </View>
      {workouts.length ? (
        // On the smallest phones it goes from edge to edge, so days stay big enough to tap.
        <View style={{ backgroundColor: c.card, borderWidth: 1, borderColor: c.line, paddingVertical: 12, ...(narrow ? { marginHorizontal: -17 } : { borderRadius: 18, paddingHorizontal: 3 }) }}>
          <Calendar now={now} marked={trained} mark="trained" open="marked" beside={0} first={workouts.at(-1)!.start} onDay={openDay} />
        </View>
      ) : null}
      <Menu
        open={day !== null}
        title={day ? dayText(fromKey(day).getTime(), now) : ''}
        onClose={() => setDay(null)}
        items={onThat(day).map((w) => ({ title: `${w.name}, ${new Date(w.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`, onPress: () => open(w.id) }))}
      />
      <View style={{ gap: 12 }}>
        <Text kind="heading" heading>History</Text>
        {workouts.length ? <WorkoutRows workouts={workouts.slice(0, shown)} /> : <Text color="mute">Workouts you finish will be here.</Text>}
        {workouts.length > shown ? <Button title="Show more" onPress={() => setShown(shown + PAGE)} /> : null}
      </View>
    </Screen>
  );
}
