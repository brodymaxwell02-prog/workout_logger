import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Chips, Field, NumberBox, Stepper } from '@/components/Field';
import { useDraft } from '@/components/hooks';
import { IconButton } from '@/components/Icon';
import { LibraryPicker } from '@/components/Library';
import { Card } from '@/components/List';
import { Screen, useBack } from '@/components/Screen';
import { Confirm, Menu } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { move, superset, tidyGroups } from '@/domain/active';
import { OWN_SPLIT, splitsOf, type Routine, type RoutineExercise } from '@/domain/routines';
import { inUnit } from '@/domain/units';
import { LIMITS, newId } from '@/domain/workout';
import { useApp } from '@/state/app';

const NEW = 'new split';

export default function EditRoutine() {
  const params = useLocalSearchParams<{ id?: string; split?: string }>();
  const { routines, settings, library } = useApp();
  const { say, saveRoutine } = useApp.getState();
  const old = routines.find((r) => r.id === params.id);
  const { draft: r, setDraft, dirty, close } = useDraft(
    `routine ${old?.id}`,
    (): Routine => old ?? { id: `routine-${newId()}`, name: '', split: params.split || OWN_SPLIT, order: Date.now(), exercises: [] },
    old ? { pathname: '/routine', params: { id: old.id } } : { pathname: '/routine', params: { split: params.split ?? OWN_SPLIT } },
  );
  const goBack = useBack('/routines');
  const [problem, setProblem] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const splits = splitsOf(routines);
  const [naming, setNaming] = useState(!splits.includes(r.split));
  const unit = settings.units;

  const change = (patch: Partial<Routine>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setProblem(null);
  };
  const setList = (fn: (list: RoutineExercise[]) => RoutineExercise[]) => {
    setDraft((d) => ({ ...d, exercises: fn(d.exercises) }));
    setProblem(null);
  };
  const edit = (i: number, patch: Partial<RoutineExercise>) => setList((list) => list.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  const save = async () => {
    const name = r.name.trim();
    if (!name) return setProblem('Give the routine a name.');
    if (routines.some((x) => x.id !== r.id && x.name.trim().toLowerCase() === name.toLowerCase())) return setProblem('You already have a routine with that name.');
    if (!r.exercises.length) return setProblem('Add at least one exercise.');
    const split = r.split.trim();
    if (!split) return setProblem('Name the split, or pick one from the list.');
    // The same split typed with other capitals is still the same split.
    const same = splits.find((s) => s.toLowerCase() === split.toLowerCase());
    if (!(await saveRoutine({ ...r, name, split: same ?? split }))) return setProblem('That did not save. Try again.');
    close();
    say('Routine saved.');
    goBack();
  };

  const at = menu === null ? undefined : r.exercises[menu];
  const next = menu === null ? undefined : r.exercises[menu + 1];
  return (
    <Screen
      title={old ? 'Edit routine' : 'New routine'}
      back="/routines"
      onBack={() => (dirty ? setAsking(true) : goBack())}
      footer={
        <>
          {problem ? <Text role="alert" kind="strong" color="accentText">{problem}</Text> : null}
          <Button title="Save routine" look="main" onPress={save} />
        </>
      }>
      <Field label="Name" value={r.name} maxLength={LIMITS.name} onChangeText={(name) => change({ name })} />
      <View style={{ gap: 6 }}>
        <Text kind="small" color="mute">Split</Text>
        <Chips
          label="Split"
          wrap
          options={[...splits.map((s) => [s, s] as const), [NEW, 'New split']]}
          value={naming ? NEW : r.split}
          onChange={(v) => {
            setNaming(v === NEW);
            change({ split: v === NEW ? '' : v });
          }}
        />
        {naming ? <Field label="Name of the new split" value={r.split} maxLength={LIMITS.name} onChangeText={(split) => change({ split })} /> : null}
      </View>
      <View style={{ gap: 12 }}>
        <Text kind="heading" heading>Exercises</Text>
        {r.exercises.map((x, i) => {
          const known = library.get(x.exercise, x.name);
          return (
            <Card key={x.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -6, marginRight: -10 }}>
                <View style={{ flex: 1 }}>
                  {x.group ? <Text kind="small" color="accentText">Superset</Text> : null}
                  <Text kind="label" heading>{known.name}</Text>
                </View>
                <IconButton name="dots" label={`Options for ${known.name}`} onPress={() => setMenu(i)} />
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {(
                  [
                    ['sets', 'Sets', 20, 1],
                    ['reps', known.hold ? 'Seconds' : 'Reps', known.hold ? 600 : 100, known.hold ? 5 : 1],
                  ] as const
                ).map(([key, title, max, step]) => (
                  <View key={key} style={{ flex: 1, gap: 4 }}>
                    <Text kind="small" color="mute">{title}</Text>
                    <Stepper label={`${known.name}, ${title.toLowerCase()}`} value={x[key]} min={1} max={max} step={step} onChange={(v) => edit(i, { [key]: v })} />
                  </View>
                ))}
              </View>
              <View style={{ gap: 4 }}>
                <Text kind="small" color="mute">Weight in {unit}. Leave it empty to use last time.</Text>
                <NumberBox label={`${known.name}, weight in ${unit}`} value={inUnit(x, unit)} max={LIMITS.weight} decimals={2} onChange={(weight) => edit(i, { weight, unit })} />
              </View>
            </Card>
          );
        })}
        <Button title="Add exercises" onPress={() => setPicking(true)} />
      </View>

      <LibraryPicker
        open={picking}
        onClose={() => setPicking(false)}
        onAdd={(list) => {
          setPicking(false);
          setList((now) => [...now, ...list.map((x) => ({ id: newId(), exercise: x.id, name: x.name, sets: 3, reps: x.hold ? 30 : 10, weight: null, unit, group: null }))]);
        }}
      />
      <Menu
        open={!!at}
        title={at ? library.get(at.exercise, at.name).name : ''}
        onClose={() => setMenu(null)}
        items={
          at && menu !== null
            ? [
                ...(menu > 0 ? [{ title: 'Move up', onPress: () => setList((l) => move(l, menu, -1)) }] : []),
                ...(next ? [{ title: 'Move down', onPress: () => setList((l) => move(l, menu, 1)) }] : []),
                ...(next ? [{ title: at.group && at.group === next.group ? 'End superset' : 'Superset with next', onPress: () => setList((l) => superset(l, menu)) }] : []),
                { title: 'Remove exercise', quiet: true, onPress: () => setList((l) => tidyGroups(l.filter((_, k) => k !== menu))) },
              ]
            : []
        }
      />
      <Confirm
        open={asking}
        title="Leave without saving?"
        text="Your changes to this routine will be gone."
        no="Keep editing"
        yes="Discard changes"
        onNo={() => setAsking(false)}
        onYes={() => {
          setAsking(false);
          close();
          goBack();
        }}
      />
    </Screen>
  );
}
