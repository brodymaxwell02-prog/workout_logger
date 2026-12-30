import { Link, useRouter } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Gear } from '@/components/Gear';
import { IconButton } from '@/components/Icon';
import { LibraryPicker } from '@/components/Library';
import { Elapsed, RestBar } from '@/components/Rest';
import { Screen, useBack, useTitle } from '@/components/Screen';
import { COL, SetRow, TYPES } from '@/components/SetRow';
import { Confirm, Menu, Sheet, type MenuItem } from '@/components/Sheet';
import { Stats } from '@/components/Stats';
import { Text } from '@/components/Text';
import * as A from '@/domain/active';
import { liveHit } from '@/domain/bests';
import { BEST, bestText, lifted, plural } from '@/domain/format';
import { countedSets, endOf, lastSets, minutes, previousFor, volumeKg } from '@/domain/stats';
import { LIMITS, SET_TYPES, type WExercise, type Workout } from '@/domain/workout';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';

const change = (step: (w: Workout) => Workout) => void useApp.getState().change(step);
const say = (text: string, action?: { title: string; run(): void }) => useApp.getState().say(text, action);

const removeSet = (x: WExercise, i: number, j: number) => {
  const gone = x.sets[j]!;
  change((w) => A.removeSet(w, i, j));
  say('Set removed.', { title: 'Undo', run: () => change((w) => A.putBackSet(w, x.id, j, gone)) });
};
const removeNote = ({ id, note }: WExercise) => {
  const set = (text: string | null) => change((w) => A.setNote(w, w.exercises.findIndex((x) => x.id === id), text));
  set(null);
  if (note) say('Note removed.', { title: 'Undo', run: () => set(note) });
};
const removeExercise = (i: number) => {
  const before = useApp.getState().active!;
  change((w) => A.removeExercise(w, i));
  say(`${before.exercises[i]!.name} removed.`, { title: 'Undo', run: () => change((w) => A.putBackExercise(w, before, i)) });
};

type CardProps = { x: WExercise; i: number; last: boolean; joined: boolean };

/** One exercise. Remembered, so typing in one does not redraw the others. */
const ExerciseCard = memo(({ x, i, last, joined }: CardProps) => {
  const c = useColors();
  const { units, restSeconds } = useApp((s) => s.settings);
  const known = useApp((s) => s.library).get(x.exercise, x.name);
  const workouts = useApp((s) => s.workouts);
  const before = useMemo(() => lastSets(workouts, x.exercise), [workouts, x.exercise]);
  const [menu, setMenu] = useState(false);
  const [setMenuAt, setSetMenuAt] = useState<number | null>(null);
  let number = 0;
  const marks = x.sets.map((s) => (s.type === 'normal' ? String(++number) : TYPES[s.type].letter));

  const items: MenuItem[] = [
    x.note === null ? { title: 'Add note', onPress: () => change((w) => A.setNote(w, i, '')) } : { title: 'Remove note', onPress: () => removeNote(x) },
    ...(i > 0 ? [{ title: 'Move up', onPress: () => change((w) => A.moveExercise(w, i, -1)) }] : []),
    ...(last ? [] : [{ title: 'Move down', onPress: () => change((w) => A.moveExercise(w, i, 1)) }]),
    ...(last ? [] : [{ title: joined ? 'End superset' : 'Superset with next', onPress: () => change((w) => A.toggleSuperset(w, i)) }]),
    { title: 'Remove exercise', quiet: true, onPress: () => removeExercise(i) },
  ];
  const check = (j: number) => {
    let problem = '';
    change((w) => {
      const r = A.toggleSet(w, i, j, { now: Date.now(), rest: restSeconds, free: known.free || x.hold });
      if ('workout' in r) return r.workout;
      problem = r.problem;
      return w;
    });
    if (problem) return say(problem);
    const { active, workouts: old } = useApp.getState();
    const best = active && liveHit(old, active, i, j);
    if (best) say(`New record: ${bestText(best, units)}. ${BEST[best.kind]}.`);
  };

  return (
    <View style={{ backgroundColor: c.card, borderWidth: 1, borderColor: x.group ? c.accent : c.line, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 8, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4 }}>
        <View style={{ flex: 1 }}>
        <Link href={{ pathname: '/exercise', params: { id: x.exercise } }} asChild>
          <Pressable role="link">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Gear exercise={known} />
              <View style={{ flex: 1 }}>
                {x.group ? <Text kind="small" color="accentText">Superset</Text> : null}
                <Text kind="label">{x.name}</Text>
                {x.goal ? <Text kind="small" color="mute">Goal: {x.goal.sets} x {x.goal.reps}{x.hold ? ' sec' : ''}</Text> : null}
              </View>
            </View>
          </Pressable>
        </Link>
        </View>
        <IconButton name="dots" label={`Options for ${x.name}`} onPress={() => setMenu(true)} />
      </View>
      {known.notes ? <Text kind="small" color="mute" style={{ paddingHorizontal: 4 }}>{known.notes}</Text> : null}
      {x.note !== null ? (
        <View style={{ paddingHorizontal: 4 }}>
          <Field label={`Note for ${x.name}`} hideLabel placeholder="Note" value={x.note} maxLength={LIMITS.note} onChangeText={(t) => change((w) => A.setNote(w, i, t))} />
        </View>
      ) : null}
      {x.sets.length ? (
        <View aria-hidden style={{ flexDirection: 'row', gap: COL.gap }}>
          {([['Set', { width: COL.set }], ['Last', { flex: 1 }], [units, { width: COL.weight }], [x.hold ? 'Sec' : 'Reps', { width: COL.reps }], ['', { width: COL.check }]] as const).map(([t, style], k) => (
            <Text key={k} kind="small" color="mute" style={[style, { fontSize: 13, textAlign: k === 1 ? 'left' : 'center' }]}>{t}</Text>
          ))}
        </View>
      ) : null}
      {x.sets.map((s, j) => (
        <SetRow
          key={s.id}
          set={s}
          mark={marks[j]!}
          name={x.name}
          hold={x.hold}
          unit={units}
          previous={previousFor(before, x.sets, j)}
          onEdit={(patch) => change((w) => A.editSet(w, i, j, patch, units))}
          onCheck={() => check(j)}
          onMenu={() => setSetMenuAt(j)}
          onRemove={() => removeSet(x, i, j)}
        />
      ))}
      <Button title="Add set" label={`Add set to ${x.name}`} onPress={() => change((w) => A.addSet(w, i, units))} />

      <Menu open={menu} title={x.name} items={items} onClose={() => setMenu(false)} />
      <Menu
        open={setMenuAt !== null}
        title="Set options"
        onClose={() => setSetMenuAt(null)}
        items={
          setMenuAt === null || !x.sets[setMenuAt]
            ? []
            : [
                ...SET_TYPES.map((t) => ({ title: TYPES[t].title, current: x.sets[setMenuAt]!.type === t, onPress: () => change((w) => A.setType(w, i, setMenuAt, t)) })),
                { title: 'Duplicate', onPress: () => change((w) => A.duplicateSet(w, i, setMenuAt)) },
                { title: 'Remove set', quiet: true, onPress: () => removeSet(x, i, setMenuAt) },
              ]
        }
      />
    </View>
  );
});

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
          <ExerciseCard key={x.id} x={x} i={i} last={i === w.exercises.length - 1} joined={!!x.group && x.group === w.exercises[i + 1]?.group} />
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
