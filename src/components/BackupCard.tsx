import { View } from 'react-native';
import { backupDue, SNOOZE } from '@/domain/reminder';
import { useApp } from '@/state/app';
import { Button } from './Button';
import { useBackup } from './hooks';
import { Card } from './List';
import { Text } from './Text';

/** Asks for a backup when one is due. Never during a workout. */
export const BackupCard = ({ now }: { now: number }) => {
  const save = useBackup();
  const { settings, workouts, meals, active } = useApp();
  if (active || !backupDue(settings, workouts, meals, now)) return null;
  return (
    <Card>
      <View style={{ gap: 4 }}>
        <Text kind="heading" heading>Save a copy of your log</Text>
        <Text color="mute">It is only on this device. Keep a backup file somewhere safe, such as Files or your email, in case you lose it.</Text>
      </View>
      <View style={{ gap: 4 }}>
        <Button title="Save a backup file" onPress={save} />
        <Button title="Not now" look="quiet" onPress={() => void useApp.getState().set({ remindAfter: Date.now() + SNOOZE })} />
      </View>
    </Card>
  );
};
