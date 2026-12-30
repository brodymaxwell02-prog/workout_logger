import { Link } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as A from '@/domain/active';
import { lastSets, previousFor } from '@/domain/stats';
import { LIMITS, SET_TYPES, type WExercise, type Workout } from '@/domain/workout';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import { Button } from './Button';
import { Field } from './Field';
import { Gear } from './Gear';
import { IconButton } from './Icon';
import { COL, SetRow, TYPES } from './SetRow';
import { Menu, type MenuItem } from './Sheet';
import { Text } from './Text';

const undo = (text: string, run: () => void) => useApp.getState().say(text, { title: 'Undo', run });

const removeSet = (change: Change, x: WExercise, i: number, j: number) => {
  const gone = x.sets[j]!;
  change((w) => A.removeSet(w, i, j));
  undo('Set removed.', () => change((w) => A.putBackSet(w, x.id, j, gone)));
};
const removeNote = (change: Change, { id, note }: WExercise) => {
  const set = (text: string | null) => change((w) => A.setNote(w, w.exercises.findIndex((x) => x.id === id), text));
  set(null);
  if (note) undo('Note removed.', () => set(note));
};
const removeExercise = (change: Change, x: WExercise, i: number) => {
  let before: Workout | undefined;
  change((w) => {
    before = w;
    return A.removeExercise(w, i);
  });
  undo(`${x.name} removed.`, () => change((w) => (before ? A.putBackExercise(w, before, i) : w)));
};

type Change = (step: (w: Workout) => Workout) => void;
type Props = {
  x: WExercise;
  i: number;
  /** When its workout began, to look up what was done the time before. */
  start: number;
  last: boolean;
  joined: boolean;
  change: Change;
  /** Without it there are no checks, for a workout that is already over. */
  check?(i: number, j: number): void;
};

/** One exercise with its sets. Remembered, so typing in one does not redraw the others. */
export const ExerciseCard = memo(({ x, i, start, last, joined, change, check }: Props) => {
  const c = useColors();
  const units = useApp((s) => s.settings.units);
  const known = useApp((s) => s.library).get(x.exercise, x.name);
  const workouts = useApp((s) => s.workouts);
  const before = useMemo(() => lastSets(workouts.filter((w) => w.start < start), x.exercise), [workouts, x.exercise, start]);
  const [menu, setMenu] = useState(false);
  const [setMenuAt, setSetMenuAt] = useState<number | null>(null);
  let number = 0;
  const marks = x.sets.map((s) => (s.type === 'normal' ? String(++number) : TYPES[s.type].letter));

  const items: MenuItem[] = [
    x.note === null ? { title: 'Add note', onPress: () => change((w) => A.setNote(w, i, '')) } : { title: 'Remove note', onPress: () => removeNote(change, x) },
    ...(i > 0 ? [{ title: 'Move up', onPress: () => change((w) => A.moveExercise(w, i, -1)) }] : []),
    ...(last ? [] : [{ title: 'Move down', onPress: () => change((w) => A.moveExercise(w, i, 1)) }]),
    ...(last ? [] : [{ title: joined ? 'End superset' : 'Superset with next', onPress: () => change((w) => A.toggleSuperset(w, i)) }]),
    { title: 'Remove exercise', quiet: true, onPress: () => removeExercise(change, x, i) },
  ];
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
          {([['Set', { width: COL.set }], ['Last', { flex: 1 }], [units, { width: COL.weight }], [x.hold ? 'Sec' : 'Reps', { width: COL.reps }], ...(check ? [['', { width: COL.check }] as const] : [])] as const).map(([t, style], k) => (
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
          onCheck={check && (() => check(i, j))}
          onMenu={() => setSetMenuAt(j)}
          onRemove={() => removeSet(change, x, i, j)}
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
                { title: 'Remove set', quiet: true, onPress: () => removeSet(change, x, i, setMenuAt) },
              ]
        }
      />
    </View>
  );
});
