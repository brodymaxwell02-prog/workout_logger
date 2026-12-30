import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Calendar } from '@/components/Calendar';
import { ExerciseCard } from '@/components/ExerciseCard';
import { Field, NumberBox } from '@/components/Field';
import { useDraft } from '@/components/hooks';
import { LibraryPicker } from '@/components/Library';
import { Card, List, RowButton } from '@/components/List';
import { Screen, useBack } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Confirm, Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { addExercise, settle } from '@/domain/active';
import { dayKey, fromKey } from '@/domain/days';
import { dayText } from '@/domain/format';
import { minutes } from '@/domain/stats';
import { LIMITS, type Workout } from '@/domain/workout';
import { useApp } from '@/state/app';

const DAY_MINUTES = 24 * 60;

/** Moves a workout to start at another time. It keeps its length. */
const startAt = (w: Workout, start: number): Workout => ({ ...w, start, end: start + ((w.end ?? w.start) - w.start) });

const Editor = ({ old }: { old: Workout }) => {
  const units = useApp((s) => s.settings.units);
  const { saveWorkout, say } = useApp.getState();
  const href = { pathname: '/edit-workout', params: { id: old.id } } as const;
  const goBack = useBack({ pathname: '/history', params: { id: old.id } });
  const { draft: w, setDraft, dirty, close } = useDraft(`workout ${old.id}`, () => old, href);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [picking, setPicking] = useState(false);
  const [dating, setDating] = useState(false);

  const change = useCallback(
    (step: (w: Workout) => Workout) => {
      setDraft(step);
      setProblem(null);
    },
    [setDraft],
  );
  const start = new Date(w.start);
  const hour = start.getHours();
  const setTime = (h: number, m: number) => change((q) => startAt(q, new Date(q.start).setHours(h, m)));

  const save = async () => {
    const name = w.name.trim();
    if (!name) return setProblem('Give the workout a name.');
    if (w.start > Date.now()) return setProblem('That start time has not come yet.');
    const { library } = useApp.getState();
    const r = settle({ ...w, name }, (x) => x.hold || library.get(x.exercise, x.name).free);
    if ('problem' in r) return setProblem(r.problem);
    if (!(await saveWorkout(r.workout))) return setProblem('That did not save. The workout may have been deleted.');
    close();
    say('Workout updated.');
    goBack();
  };

  return (
    <Screen
      title="Edit workout"
      back={{ pathname: '/history', params: { id: old.id } }}
      onBack={() => (dirty ? setAsking(true) : goBack())}
      footer={
        <>
          {problem ? <Text role="alert" kind="strong" color="accentText">{problem}</Text> : null}
          <Button title="Save changes" look="main" onPress={save} />
        </>
      }>
      <Field label="Name" value={w.name} maxLength={LIMITS.name} onChangeText={(name) => change((q) => ({ ...q, name }))} />
      <List>
        <RowButton title="Day" note={dayText(w.start, Date.now())} onPress={() => setDating(true)} />
      </List>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <View style={{ gap: 6 }}>
            <Text kind="small" color="mute">Started at</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 52 }}><NumberBox label="Hour it started" value={hour % 12 || 12} max={12} onChange={(h) => h && setTime((h % 12) + (hour < 12 ? 0 : 12), start.getMinutes())} /></View>
              <Text kind="strong">:</Text>
              <View style={{ width: 52 }}><NumberBox label="Minute it started" value={start.getMinutes()} max={59} digits={2} onChange={(m) => m !== null && setTime(hour, m)} /></View>
              <Segmented label="Half of the day" value={hour < 12 ? 'am' : 'pm'} options={[['am', 'AM'], ['pm', 'PM']]} onChange={(v) => setTime((hour % 12) + (v === 'pm' ? 12 : 0), start.getMinutes())} />
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Text kind="small" color="mute">Minutes</Text>
            <View style={{ width: 76 }}><NumberBox label="Length in minutes" value={minutes(w)} max={DAY_MINUTES} onChange={(m) => m && change((q) => ({ ...q, end: q.start + m * 60_000 }))} /></View>
          </View>
        </View>
      </Card>
      <View style={{ gap: 12 }}>
        <Text kind="heading" heading>Exercises</Text>
        {w.exercises.map((x, i) => (
          <ExerciseCard key={x.id} x={x} i={i} start={w.start} last={i === w.exercises.length - 1} joined={!!x.group && x.group === w.exercises[i + 1]?.group} change={change} />
        ))}
        <Button title="Add exercises" onPress={() => setPicking(true)} />
      </View>
      <Field label="Workout note" value={w.note} maxLength={LIMITS.note} multiline onChangeText={(note) => change((q) => ({ ...q, note }))} />

      <LibraryPicker
        open={picking}
        onClose={() => setPicking(false)}
        onAdd={(list) => {
          setPicking(false);
          const workouts = useApp.getState().workouts.filter((q) => q.start < w.start);
          change((q) => list.reduce((acc, x) => addExercise(acc, x, null, { workouts, unit: units }), q));
        }}
      />
      <Sheet open={dating} title="Which day was it?" onClose={() => setDating(false)}>
        <Calendar
          now={Date.now()}
          at={w.start}
          marked={new Set([dayKey(w.start)])}
          mark="chosen"
          open="all"
          beside={20}
          onDay={(key) => {
            const d = fromKey(key);
            change((q) => startAt(q, new Date(q.start).setFullYear(d.getFullYear(), d.getMonth(), d.getDate())));
            setDating(false);
          }}
        />
        <Button title="Close" onPress={() => setDating(false)} />
      </Sheet>
      <Confirm
        open={asking}
        title="Leave without saving?"
        text="Your changes to this workout will be gone."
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
};

export default function EditWorkout() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const old = useApp((s) => s.workouts.find((w) => w.id === id));
  if (!old)
    return (
      <Screen title="Workout not found" back="/workouts">
        <Text>It may have been deleted.</Text>
        <Button title="Go to workouts" onPress={() => router.replace('/workouts')} />
      </Screen>
    );
  return <Editor key={old.id} old={old} />;
}
