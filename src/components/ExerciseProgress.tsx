import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { weightText } from '@/domain/format';
import { measuresOf, points, since, type Measure, type Range } from '@/domain/progress';
import { clock } from '@/domain/units';
import { useApp } from '@/state/app';
import { Chart } from './Chart';
import { Chips } from './Field';
import { Badge } from './List';
import { Text } from './Text';

const TITLES: Record<Measure, string> = { e1rm: 'One-rep max', weight: 'Weight', reps: 'Reps', volume: 'Total lifted', time: 'Time' };
const NOTES: Record<Measure, string> = {
  e1rm: 'The most you could likely lift once, estimated from your best set of 12 reps or fewer.',
  weight: 'Your heaviest set in each workout.',
  reps: 'Your most reps in one set in each workout.',
  volume: 'Weight times reps, added up in each workout.',
  time: 'Your longest hold in each workout.',
};

/** How one exercise has changed over time. */
export const ExerciseProgress = ({ id, name, range, now }: { id: string; name: string; range: Range; now: number }) => {
  const workouts = useApp((s) => s.workouts);
  const unit = useApp((s) => s.settings.units);
  const [wanted, setWanted] = useState<Measure>('e1rm');
  const measures = useMemo(() => measuresOf(workouts, id), [workouts, id]);
  const measure = measures.includes(wanted) ? wanted : measures[0];
  const list = useMemo(() => (measure ? points(workouts, id, measure, since(range, now)) : []), [workouts, id, measure, range, now]);
  if (!measure) return <Text color="mute">Nothing to chart yet.</Text>;

  const show = (v: number) => (measure === 'reps' ? `${v} ${v === 1 ? 'rep' : 'reps'}` : measure === 'time' ? (v < 60 ? `${v} sec` : clock(v)) : weightText(v, unit));
  const change = list.length > 1 ? list.at(-1)!.value - list[0]!.value : 0;
  const years = list.length && new Date(list[0]!.at).getFullYear() !== new Date(now).getFullYear();
  return (
    <View style={{ gap: 12 }}>
      {measures.length > 1 ? <Chips wrap label="What to chart" options={measures.map((m) => [m, TITLES[m]] as const)} value={measure} onChange={(m) => setWanted(m as Measure)} /> : null}
      {list.length ? (
        <>
          {show(Math.abs(change)) !== show(0) ? <View style={{ alignItems: 'flex-start' }}><Badge text={`${change > 0 ? 'Up' : 'Down'} ${show(Math.abs(change))}`} /></View> : null}
          <Chart
            key={`${id} ${measure} ${range}`}
            kind="line"
            label={`${name}, ${TITLES[measure].toLowerCase()}`}
            whole={measure === 'reps' || measure === 'time'}
            show={show}
            points={list.map((p) => ({ ...p, title: new Date(p.at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(years ? { year: 'numeric' } : {}) }) }))}
            unit={measure === 'reps' || measure === 'time' ? undefined : unit}
          />
          {list.length === 1 ? <Text kind="small" color="mute">Do it once more to see a line.</Text> : null}
        </>
      ) : (
        <Text color="mute">Not done in this time.</Text>
      )}
      <Text kind="small" color="mute">{NOTES[measure]}</Text>
    </View>
  );
};
