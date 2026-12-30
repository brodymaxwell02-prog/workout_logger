import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { List } from '@/components/List';
import { RecordRow } from '@/components/Records';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { insights, type Hit } from '@/domain/bests';
import { logged } from '@/domain/progress';
import { useApp } from '@/state/app';

const PAGE = 30;

export default function Records() {
  const workouts = useApp((s) => s.workouts);
  const [shown, setShown] = useState(PAGE);
  const { bests, longest, total } = insights(workouts);
  // The best thing to show for each exercise: its heaviest set, or its most reps or longest hold.
  const each = useMemo(
    () =>
      logged(workouts).flatMap(({ id, name }): Hit[] => {
        const b = bests.get(id);
        const best = b?.weight ?? b?.time ?? b?.reps;
        return best ? [{ exercise: id, name, hold: best.kind === 'time', best }] : [];
      }),
    [workouts, bests],
  );
  return (
    <Screen title="Records" back="/progress">
      {workouts.length ? (
        <>
          <View style={{ gap: 12 }}>
            <Text kind="heading" heading>Whole workouts</Text>
            <List>
              {[longest, total].map((best) => (best ? <RecordRow key={best.kind} hit={{ exercise: null, best }} href={{ pathname: '/history', params: { id: best.workout } }} /> : null))}
            </List>
          </View>
          {each.length ? (
            <View style={{ gap: 12 }}>
              <Text kind="heading" heading>Exercises</Text>
              <List>
                {each.slice(0, shown).map((hit) => <RecordRow key={hit.exercise} hit={hit} href={{ pathname: '/exercise', params: { id: hit.exercise! } }} />)}
              </List>
              {each.length > shown ? <Button title="Show more" onPress={() => setShown(shown + PAGE)} /> : null}
            </View>
          ) : null}
        </>
      ) : (
        <Text color="mute">Finish a workout and your bests will be here.</Text>
      )}
    </Screen>
  );
}
