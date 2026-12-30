import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { ExerciseProgress } from '@/components/ExerciseProgress';
import { Gear } from '@/components/Gear';
import { Card, List, RowButton } from '@/components/List';
import { Screen, useBack } from '@/components/Screen';
import { Confirm } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { pickPhoto } from '@/data/photo';
import { insights } from '@/domain/bests';
import { BEST, bestText, dayText, onDay, setText } from '@/domain/format';
import { useApp } from '@/state/app';

type Steps = Record<string, string[]>;

export default function ExerciseInfo() {
  const router = useRouter();
  const goBack = useBack('/exercises');
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const { library, workouts, own, photos, settings } = useApp();
  const { say, setPhoto, removeOwn } = useApp.getState();
  const [steps, setSteps] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [now] = useState(() => Date.now());
  const past = useMemo(
    () => workouts.flatMap((w) => w.exercises.filter((x) => x.exercise === id).map((x) => ({ w, x }))).slice(0, 5),
    [workouts, id],
  );
  const x = library.get(id, past[0]?.x.name ?? '');
  const best = Object.values(insights(workouts).bests.get(id) ?? {});
  const mine = own.find((o) => o.id === id && !o.removed);
  const known = !!mine || (!x.own && library.list.some((y) => y.id === id));

  useEffect(() => {
    let here = true;
    // The instructions are half a megabyte, so they load only when an exercise is opened.
    void import('../../assets/data/how.json').then(
      (all) => here && setSteps((all.default as unknown as Steps)[id] ?? []),
      () => {},
    );
    return () => {
      here = false;
    };
  }, [id]);

  if (!x.name)
    return (
      <Screen title="Exercise not found" back="/exercises">
        <Text>It may have been removed.</Text>
        <Button title="Open the library" onPress={() => router.replace('/exercises')} />
      </Screen>
    );

  const choose = async () => {
    try {
      const photo = await pickPhoto();
      if (photo && (await setPhoto(id, photo))) say('Photo saved.');
    } catch {
      say('That photo could not be opened. Try another one.');
    }
  };

  return (
    <Screen title={x.name} back="/exercises">
      <Gear exercise={x} big />
      <View style={{ gap: 4 }}>
        <Text kind="strong">{x.muscle}, {x.equipment.toLowerCase()}</Text>
        {x.also.length ? <Text color="mute">Also works {x.also.join(', ').toLowerCase()}</Text> : null}
        {mine?.notes ? <Text style={{ marginTop: 8 }}>{mine.notes}</Text> : null}
      </View>
      {known ? (
        <View style={{ gap: 8 }}>
          {mine ? <Button title="Edit exercise" onPress={() => router.push({ pathname: '/own-exercise', params: { id } })} /> : null}
          {mine ? null : <Button title={photos[id] ? 'Change your photo' : 'Use your own photo'} onPress={choose} />}
          {photos[id] && !mine ? <Button title="Remove your photo" look="quiet" onPress={() => void setPhoto(id, null)} /> : null}
        </View>
      ) : (
        <Text color="mute">You removed this exercise. Past workouts keep its name.</Text>
      )}
      {best.length ? (
        <Card>
          <Text kind="heading" heading>Your bests</Text>
          {best.map((b) => (
            <View key={b.kind}>
              <Text kind="heading">{bestText(b, settings.units)}</Text>
              <Text kind="small" color="mute">{BEST[b.kind]}, {onDay(b.at, Date.now())}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      {past.length ? (
        <Card>
          <Text kind="heading" heading>Over time</Text>
          <ExerciseProgress id={id} name={x.name} range="all" now={now} />
        </Card>
      ) : null}
      {past.length ? (
        <View style={{ gap: 12 }}>
          <Text kind="heading" heading>Last times</Text>
          <List>
            {past.map(({ w, x: done }) => (
              <RowButton
                key={done.id}
                title={dayText(w.start, Date.now())}
                note={done.sets.map((s) => setText(s, settings.units, done.hold, true)).join(', ')}
                href={{ pathname: '/history', params: { id: w.id } }}
              />
            ))}
          </List>
        </View>
      ) : null}
      {steps.length ? (
        <View style={{ gap: 10 }}>
          <Text kind="heading" heading>How to do it</Text>
          {steps.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              <Text kind="strong" color="accentText" style={{ width: 20 }}>{i + 1}</Text>
              <Text style={{ flex: 1 }}>{s}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {mine ? <Button title="Remove exercise" look="quiet" onPress={() => setAsking(true)} /> : null}
      <Confirm
        open={asking}
        title={`Remove ${x.name}?`}
        text="Its photo and notes are deleted for good. Past workouts and routines keep its name."
        no="Keep it"
        yes="Remove it with its photo and notes"
        onNo={() => setAsking(false)}
        onYes={async () => {
          setAsking(false);
          if (!(await removeOwn(id))) return;
          say('Removed. Past workouts keep its name.');
          goBack();
        }}
      />
    </Screen>
  );
}
