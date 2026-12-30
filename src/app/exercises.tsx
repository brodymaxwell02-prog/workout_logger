import { useRouter } from 'expo-router';
import { LibraryList } from '@/components/Library';
import { Screen } from '@/components/Screen';

export default function Exercises() {
  const router = useRouter();
  return (
    <Screen title="Exercises" back="/routines">
      <LibraryList onNew={() => router.push('/own-exercise')} />
    </Screen>
  );
}
