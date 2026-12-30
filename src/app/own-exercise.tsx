import { useLocalSearchParams, useRouter } from 'expo-router';
import { OwnForm } from '@/components/OwnForm';
import { Screen } from '@/components/Screen';
import { useApp } from '@/state/app';

export default function OwnExercise() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  // An address for an exercise that is gone makes a new one instead.
  const real = useApp((s) => (s.own.some((x) => x.id === id && !x.removed) ? id! : null));
  return (
    <Screen title={real ? 'Edit exercise' : 'New exercise'} back="/exercises">
      <OwnForm
        id={real}
        onDone={(saved) => {
          useApp.getState().say('Exercise saved.');
          if (real && router.canGoBack()) router.back();
          else router.replace({ pathname: '/exercise', params: { id: saved } });
        }}
      />
    </Screen>
  );
}
