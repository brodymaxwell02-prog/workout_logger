import type { Workout } from '@/domain/workout';
import { dayText, namesOf, plural } from '@/domain/format';
import { countedSets, minutes } from '@/domain/stats';
import { List, RowButton } from './List';

export const WorkoutRows = ({ workouts }: { workouts: Workout[] }) => (
  <List>
    {workouts.map((w) => (
      <RowButton
        key={w.id}
        title={w.name}
        note={`${dayText(w.start, Date.now())}, ${minutes(w)} min, ${plural(countedSets(w), 'set')}\n${namesOf(w)}`}
        href={{ pathname: '/history', params: { id: w.id } }}
      />
    ))}
  </List>
);
