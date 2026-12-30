import { insights } from '@/domain/bests';
import type { Workout } from '@/domain/workout';
import { dayText, namesOf, plural } from '@/domain/format';
import { countedSets, minutes } from '@/domain/stats';
import { useApp } from '@/state/app';
import { List, RowButton } from './List';

export const WorkoutRows = ({ workouts }: { workouts: Workout[] }) => {
  const { hits } = insights(useApp((s) => s.workouts));
  return (
    <List>
      {workouts.map((w) => (
        <RowButton
          key={w.id}
          title={w.name}
          badge={hits.has(w.id) ? plural(hits.get(w.id)!.length, 'record') : undefined}
          note={`${dayText(w.start, Date.now())}, ${minutes(w)} min, ${plural(countedSets(w), 'set')}\n${namesOf(w)}`}
          href={{ pathname: '/history', params: { id: w.id } }}
        />
      ))}
    </List>
  );
};
