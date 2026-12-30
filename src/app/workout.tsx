import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { ExerciseCard } from '@/components/ExerciseCard';
import { Field } from '@/components/Field';
import { IconButton } from '@/components/Icon';
import { LibraryPicker } from '@/components/Library';
import { Elapsed, RestBar } from '@/components/Rest';
import { Screen, useBack, useTitle } from '@/components/Screen';
import { Confirm, Sheet } from '@/components/Sheet';
import { Stats } from '@/components/Stats';
import { Text } from '@/components/Text';
import * as A from '@/domain/active';
import { liveHit } from '@/domain/bests';
import { BEST, bestText, lifted, plural } from '@/domain/format';
import { countedSets, endOf, minutes, volumeKg } from '@/domain/stats';
import { LIMITS, type Workout } from '@/domain/workout';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';

const change = (step: (w: Workout) => Workout) => void useApp.getState().change(step);
const say = (text: string) => useApp.getState().say(text);

/** Checks a set, or says why it cannot be checked yet. */
const check = (i: number, j: number) => {
  const { library, settings, workouts } = useApp.getState();
  let problem = '';
  change((w) => {
    const x = w.exercises[i];
    if (!x) return w;
    const r = A.toggleSet(w, i, j, { now: Date.now(), rest: settings.restSeconds, free: library.get(x.exercise, x.name).free || x.hold });
    if ('workout' in r) return r.workout;
    problem = r.problem;
    return w;
  });
  if (problem) return say(problem);
  const { active } = useApp.getState();
  const best = active && liveHit(workouts, active, i, j);
  if (best) say(`New record: ${bestText(best, settings.units)}. ${BEST[best.kind]}.`);
};

export default function Logger() {
  const c = useColors();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const w = useApp((s) => s.active);
  const units = useApp((s) => s.settings.units);
  const { finishWorkout, discardWorkout } = useApp.getState();
  const goBack = useBack('/');
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  // While leaving, the workout is already gone from here, and the empty screen would flash.
  const [leaving, setLeaving] = useState(false);
  useTitle(w?.name ?? 'Workout');

  if (leaving) return null;
  if (!w)
    return (
      <Screen title="No workout going" back="/">
        <Text>Start one from Home, or pick a routine.</Text>
        <Button title="Go to routines" look="main" onPress={() => router.replace('/routines')} />
      </Screen>
    );

  const left = A.unchecked(w);
  const leftOut = left.reduce((n, x) => n + x.sets, 0);
  const sets = countedSets(w);
  const anyDone = w.exercises.some((x) => x.sets.some((s) => s.done));
  const discard = async () => {
    setDiscarding(false);
    setFinishing(false);
    setLeaving(true);
    await discardWorkout();
    if (useApp.getState().active) return setLeaving(false);
    say('Workout discarded.');
    goBack();
  };
  const finish = async () => {
    setFinishing(false);
    setLeaving(true);
    const done = await finishWorkout();
    if (!done) return setLeaving(false);
    say('Workout saved.');
    router.replace({ pathname: '/history', params: { id: done.id, fresh: '1' } });
  };

  return (
    <View role="main" style={{ flex: 1 }}>
      <View style={{ paddingTop: top + 6, paddingBottom: 6, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: 1, borderColor: c.line }}>
        <IconButton name="down" label="Keep it going and look around" onPress={goBack} />
        <View style={{ flex: 1 }}>
          <Text kind="heading" heading aria-level={1} numberOfLines={1}>{w.name}</Text>
          <Text kind="small" color="mute" role="timer" style={{ fontVariant: ['tabular-nums'] }}><Elapsed start={w.start} /></Text>
        </View>
        <Button title="Finish" look="main" onPress={() => setFinishing(true)} />
      </View>
      <ScrollView style={{ flex: 1 }} tabIndex={0} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, paddingBottom: 28, gap: 12 }}>
        {w.exercises.length ? null : <Text color="mute" style={{ textAlign: 'center', paddingVertical: 20 }}>Add your first exercise.</Text>}
        {w.exercises.map((x, i) => (
          <ExerciseCard key={x.id} x={x} i={i} start={w.start} last={i === w.exercises.length - 1} joined={!!x.group && x.group === w.exercises[i + 1]?.group} change={change} check={check} />
        ))}
        <Button title="Add exercises" look={w.exercises.length ? 'plain' : 'main'} onPress={() => setPicking(true)} />
        <Field label="Workout note" value={w.note} maxLength={LIMITS.note} multiline onChangeText={(note) => change((q) => ({ ...q, note }))} />
        <Button title="Discard workout" look="quiet" onPress={() => setDiscarding(true)} />
      </ScrollView>
      {w.rest ? (
        <View style={{ padding: 12, paddingBottom: Math.max(12, bottom), backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line }}>
          <RestBar />
        </View>
      ) : null}

      <LibraryPicker
        open={picking}
        onClose={() => setPicking(false)}
        onAdd={(list) => {
          setPicking(false);
          const { workouts } = useApp.getState();
          change((q) => list.reduce((acc, x) => A.addExercise(acc, x, null, { workouts, unit: units }), q));
        }}
      />
      <Sheet open={finishing} title={anyDone ? `Finish ${w.name}?` : 'No finished sets yet'} onClose={() => setFinishing(false)}>
        {anyDone ? (
          <>
            <Stats items={[[String(minutes({ ...w, end: endOf(w, Date.now()) })), 'min'], [String(sets), sets === 1 ? 'set' : 'sets'], [lifted(volumeKg(w), units), `${units} lifted`]]} />
            {leftOut ? (
              <View>
                <Text kind="strong">{plural(leftOut, 'unchecked set')} will be left out:</Text>
                {left.map((x, k) => <Text key={k} color="mute">{x.name}, {x.sets}</Text>)}
              </View>
            ) : null}
            <Button title="Finish workout" look="main" onPress={finish} />
            <Button title="Keep going" onPress={() => setFinishing(false)} />
          </>
        ) : (
          <>
            <Text color="mute">Tap the check next to a set when you have done it.</Text>
            <Button title="Keep going" look="main" onPress={() => setFinishing(false)} />
            <Button title="Discard workout" onPress={discard} />
          </>
        )}
      </Sheet>
      <Confirm open={discarding} title="Discard this workout?" text="Everything you logged in it will be gone." no="Keep going" yes="Discard workout" onNo={() => setDiscarding(false)} onYes={discard} />
    </View>
  );
}
