import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Bars } from '@/components/Bars';
import { Button } from '@/components/Button';
import { Chart } from '@/components/Chart';
import { ExerciseProgress } from '@/components/ExerciseProgress';
import { Chips, Field } from '@/components/Field';
import { useNow } from '@/components/hooks';
import { Card, List, RowButton } from '@/components/List';
import { RecordRow } from '@/components/Records';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Sheet } from '@/components/Sheet';
import { Stats } from '@/components/Stats';
import { Text } from '@/components/Text';
import { insights } from '@/domain/bests';
import { midnight } from '@/domain/days';
import { lifted, plural, timeText, weightText } from '@/domain/format';
import { breakdown, buckets, every, logged, RANGES, since, type Range } from '@/domain/progress';
import { countedSets, minutes, volumeKg } from '@/domain/stats';
import type { Workout } from '@/domain/workout';
import { useApp } from '@/state/app';

const ROWS = 8;
type What = 'kg' | 'workouts' | 'minutes';
const VALUE: Record<What, (w: Workout) => number> = { kg: volumeKg, workouts: () => 1, minutes };
const WHAT: Record<What, string> = { kg: 'Weight lifted', workouts: 'Workouts', minutes: 'Time' };

const day = (t: number, year = false) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });

/** Weight, workouts or time for each day, week or month. */
const Training = ({ list, range, now }: { list: Workout[]; range: Range; now: number }) => {
  const { units, weekStart } = useApp((s) => s.settings);
  const [what, setWhat] = useState<What>('kg');
  const size = every(list, range, now);
  const bars = useMemo(() => buckets(list, range, now, weekStart, VALUE[what]), [list, range, now, weekStart, what]);
  const show = (v: number) => (what === 'kg' ? `${lifted(v, units)} ${units}` : what === 'workouts' ? plural(v, 'workout') : timeText(v));
  const title = (from: number, to: number) => {
    const d = new Date(from);
    if (size === 'year') return String(d.getFullYear());
    if (size === 'month') return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (size === 'day') return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    return `${day(from)} to ${day(Math.min(midnight(to, -1), now))}`;
  };
  return (
    <Card>
      <Text kind="heading" heading>Training by {size}</Text>
      <Chips wrap label="What to count" options={(Object.keys(WHAT) as What[]).map((k) => [k, WHAT[k]] as const)} value={what} onChange={(v) => setWhat(v as What)} />
      <Chart
        key={`${range} ${what}`}
        kind="bar"
        label={`${WHAT[what]} by ${size}`}
        whole={what !== 'kg'}
        unit={what === 'kg' ? units : undefined}
        show={show}
        points={bars.map((b) => ({ at: b.from, title: title(b.from, b.to), value: b.value }))}
      />
    </Card>
  );
};

const OneExercise = ({ range, now }: { range: Range; now: number }) => {
  const workouts = useApp((s) => s.workouts);
  const library = useApp((s) => s.library);
  const all = useMemo(() => logged(workouts).map((x) => ({ ...x, name: library.get(x.id, x.name).name })), [workouts, library]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [text, setText] = useState('');
  const x = all.find((y) => y.id === chosen) ?? all[0];
  if (!x) return null;
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = all.filter((y) => words.every((w) => y.name.toLowerCase().includes(w)));
  const close = () => {
    setPicking(false);
    setText('');
  };
  return (
    <Card>
      <Text kind="heading" heading>{x.name}</Text>
      <ExerciseProgress key={x.id} id={x.id} name={x.name} range={range} now={now} />
      {all.length > 1 ? <Button title="Pick another exercise" onPress={() => setPicking(true)} /> : null}
      <Sheet open={picking} title="Exercises you have done" onClose={close}>
        {all.length > ROWS ? <Field label="Search your exercises" hideLabel placeholder="Search your exercises" value={text} onChangeText={setText} autoCorrect={false} inputMode="search" /> : null}
        {found.length ? (
          <View>
            {found.slice(0, 60).map((y) => (
              <RowButton
                key={y.id}
                title={y.name}
                note={plural(y.times, 'workout')}
                onPress={() => {
                  setChosen(y.id);
                  close();
                }}
              />
            ))}
          </View>
        ) : (
          <Text color="mute">Nothing matches.</Text>
        )}
        <Button title="Close" onPress={close} />
      </Sheet>
    </Card>
  );
};

const Breakdown = ({ list }: { list: Workout[] }) => {
  const library = useApp((s) => s.library);
  const unit = useApp((s) => s.settings.units);
  const [by, setBy] = useState<'muscle' | 'exercise'>('muscle');
  const [what, setWhat] = useState<'sets' | 'kg'>('sets');
  const [all, setAll] = useState(false);
  const rows = useMemo(() => breakdown(list, library, by).filter((r) => r[what] > 0).sort((a, b) => b[what] - a[what]), [list, library, by, what]);
  return (
    <Card>
      <Text kind="heading" heading>Where your work goes</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Segmented label="Group by" value={by} options={[['muscle', 'Muscles'], ['exercise', 'Exercises']]} onChange={(v) => setBy(v)} />
        <Segmented label="Count" value={what} options={[['sets', 'Sets'], ['kg', 'Weight']]} onChange={(v) => setWhat(v)} />
      </View>
      {rows.length ? (
        <Bars
          label={`${what === 'sets' ? 'Sets' : 'Weight lifted'} by ${by}`}
          items={rows.slice(0, all ? rows.length : ROWS).map((r) => ({ name: r.name, value: r[what], shown: what === 'sets' ? plural(r.sets, 'set') : `${lifted(r.kg, unit)} ${unit}` }))}
        />
      ) : (
        <Text color="mute">Nothing lifted in this time.</Text>
      )}
      {rows.length > ROWS ? <Button title={all ? 'Show fewer' : `Show all ${rows.length}`} look="quiet" onPress={() => setAll(!all)} /> : null}
      {by === 'muscle' ? <Text kind="small" color="mute">Each set counts once for its main muscle and half for the muscles that help.</Text> : null}
    </Card>
  );
};

export default function Progress() {
  const router = useRouter();
  const workouts = useApp((s) => s.workouts);
  const units = useApp((s) => s.settings.units);
  // Only the day matters here, so everything stays as it is until midnight.
  const now = midnight(useNow(60_000), 1) - 1;
  const [range, setRange] = useState<Range>('90');
  const list = useMemo(() => workouts.filter((w) => w.start >= since(range, now)), [workouts, range, now]);
  const { hits } = insights(workouts);
  // One row for each exercise in a workout, even when it set several kinds of record.
  const recent = list.flatMap((w) => (hits.get(w.id) ?? []).filter((h, i, all) => all.findIndex((q) => q.exercise === h.exercise) === i));

  if (!workouts.length)
    return (
      <Screen title="Progress">
        <Text color="mute">Finish a workout and your strength, records and charts will be here.</Text>
        <Button title="Pick a routine" look="main" onPress={() => router.navigate('/routines')} />
      </Screen>
    );

  // Someone who just started is not compared with weeks before their first workout.
  const weeks = Math.max(1, (now - Math.max(since(range, now), workouts.at(-1)!.start)) / (7 * 864e5));
  const sum = (value: (w: Workout) => number) => list.reduce((n, w) => n + value(w), 0);
  return (
    <Screen title="Progress">
      <Chips label="Time" options={RANGES} value={range} onChange={(v) => setRange(v as Range)} />
      <View style={{ gap: 8 }}>
        <Stats items={[[String(list.length), list.length === 1 ? 'workout' : 'workouts'], [sum(countedSets).toLocaleString('en-US'), 'sets'], [timeText(list.length ? Math.round(sum(minutes) / list.length) : 0), 'on average']]} />
        <Stats items={[[weightText(sum(volumeKg), units), 'lifted'], [(list.length / weeks).toLocaleString('en-US', { maximumFractionDigits: 1 }), 'workouts a week']]} />
      </View>
      {list.length ? (
        <>
          <Training list={list} range={range} now={now} />
          <OneExercise range={range} now={now} />
          <Breakdown list={list} />
        </>
      ) : (
        <Text color="mute">No workouts in this time. Pick a longer one above.</Text>
      )}
      <View style={{ gap: 12 }}>
        <Text kind="heading" heading>New records</Text>
        {recent.length ? (
          <List>
            {recent.slice(0, 5).map((h) => <RecordRow key={`${h.best.workout} ${h.exercise} ${h.best.kind}`} hit={h} href={{ pathname: '/history', params: { id: h.best.workout } }} />)}
          </List>
        ) : (
          <Text color="mute">None in this time. Beat an earlier workout to set one.</Text>
        )}
        <Button title="See all your bests" onPress={() => router.push('/records')} />
      </View>
    </Screen>
  );
}
