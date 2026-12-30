import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { useStart } from '@/components/hooks';
import { Card } from '@/components/List';
import { NewRecords } from '@/components/Records';
import { Screen, useBack } from '@/components/Screen';
import { TYPES } from '@/components/SetRow';
import { Confirm } from '@/components/Sheet';
import { Stats } from '@/components/Stats';
import { Text } from '@/components/Text';
import { insights } from '@/domain/bests';
import { dayText, lifted, plural, setText } from '@/domain/format';
import { countedSets, minutes, volumeKg } from '@/domain/stats';
import { useApp } from '@/state/app';

export default function PastWorkout() {
  const router = useRouter();
  const start = useStart();
  const goBack = useBack('/workouts');
  const { id, fresh } = useLocalSearchParams<{ id?: string; fresh?: string }>();
  const w = useApp((s) => s.workouts.find((x) => x.id === id));
  const unit = useApp((s) => s.settings.units);
  const hits = insights(useApp((s) => s.workouts)).hits.get(id ?? '') ?? [];
  const { deleteWorkout, say } = useApp.getState();
  const [asking, setAsking] = useState(false);

  if (!w)
    return (
      <Screen title="Workout not found" back="/workouts">
        <Text>It may have been deleted.</Text>
        <Button title="Go to workouts" onPress={() => router.replace('/workouts')} />
      </Screen>
    );

  const sets = countedSets(w);
  const time = new Date(w.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return (
    <Screen title={w.name} back="/workouts">
      <Text color="mute" style={{ marginTop: -16 }}>{dayText(w.start, Date.now())} at {time}</Text>
      <Stats items={[[String(minutes(w)), 'min'], [String(sets), sets === 1 ? 'set' : 'sets'], [lifted(volumeKg(w), unit), `${unit} lifted`]]} />
      {hits.length ? <NewRecords hits={hits} fresh={fresh === '1'} /> : null}
      {w.note ? <Text>{w.note}</Text> : null}
      <View style={{ gap: 12 }}>
        {w.exercises.map((x) => {
          let number = 0;
          return (
            <Card key={x.id} gap={8}>
              <View>
                {x.group ? <Text kind="small" color="accentText">Superset</Text> : null}
                <Text kind="label" heading aria-level={2}>{x.name}</Text>
                {x.note ? <Text kind="small" color="mute">{x.note}</Text> : null}
              </View>
              {x.sets.map((s) => (
                <View key={s.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <Text kind="strong" color="mute" style={{ width: 24 }}>{s.type === 'normal' ? ++number : TYPES[s.type].letter}</Text>
                  <Text style={{ flex: 1 }}>{setText(s, unit, x.hold, true)}</Text>
                  {s.type === 'normal' ? null : <Text kind="small" color="mute">{TYPES[s.type].title}</Text>}
                </View>
              ))}
            </Card>
          );
        })}
      </View>
      <View style={{ gap: 8 }}>
        <Button title="Repeat this workout" look="main" onPress={() => start({ workout: w })} />
        <Button title="Edit workout" onPress={() => router.push({ pathname: '/edit-workout', params: { id: w.id } })} />
        <Button title="Delete workout" look="quiet" onPress={() => setAsking(true)} />
      </View>
      <Confirm
        open={asking}
        title={`Delete ${w.name}?`}
        text={`${plural(w.exercises.length, 'exercise')} from ${dayText(w.start, Date.now())} will be gone for good.`}
        no="Keep it"
        yes="Delete workout"
        onNo={() => setAsking(false)}
        onYes={async () => {
          setAsking(false);
          if (!(await deleteWorkout(w.id))) return;
          say('Workout deleted.');
          goBack();
        }}
      />
    </Screen>
  );
}
