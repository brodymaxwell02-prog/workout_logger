import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { useStart } from '@/components/hooks';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { WorkoutRows } from '@/components/WorkoutRows';
import { useApp } from '@/state/app';

const PAGE = 20;

export default function Workouts() {
  const router = useRouter();
  const start = useStart();
  const workouts = useApp((s) => s.workouts);
  const going = useApp((s) => !!s.active);
  const [shown, setShown] = useState(PAGE);
  return (
    <Screen title="Workouts">
      <View style={{ gap: 8 }}>
        {going ? (
          <Button title="Resume workout" look="main" onPress={() => router.push('/workout')} />
        ) : (
          <>
            <Button title="Start an empty workout" look="main" onPress={() => start(null)} />
            <Button title="Pick a routine" onPress={() => router.navigate('/routines')} />
          </>
        )}
      </View>
      <View style={{ gap: 12 }}>
        <Text kind="heading" heading>History</Text>
        {workouts.length ? <WorkoutRows workouts={workouts.slice(0, shown)} /> : <Text color="mute">Workouts you finish will be here.</Text>}
        {workouts.length > shown ? <Button title="Show more" onPress={() => setShown(shown + PAGE)} /> : null}
      </View>
    </Screen>
  );
}
