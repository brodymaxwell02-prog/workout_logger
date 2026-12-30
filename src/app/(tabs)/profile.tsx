import Constants from 'expo-constants';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Confirm } from '@/components/Sheet';
import { Stepper } from '@/components/Field';
import { Card, List, Row, RowButton } from '@/components/List';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Stats } from '@/components/Stats';
import { Text } from '@/components/Text';
import { PAGES } from '@/content/legal';
import { pickFile, saveFile } from '@/data/files';
import { useUpdate } from '@/data/web-app';
import { lifted } from '@/domain/format';
import { REST } from '@/domain/settings';
import { streak, volumeKg } from '@/domain/stats';
import { clock } from '@/domain/units';
import { useApp } from '@/state/app';

const Settings = () => {
  const { look, weekStart, units, restSeconds } = useApp((s) => s.settings);
  const set = useApp((s) => s.set);
  return (
    <View style={{ gap: 12 }}>
      <Text kind="heading" heading>Settings</Text>
      <List>
        <Row title="Units">
          <Segmented label="Units" value={units} options={[['lb', 'lb'], ['kg', 'kg']]} onChange={(v) => set({ units: v })} />
        </Row>
        <Row title="Rest timer" note="Starts when you check a set">
          <Stepper label="Rest timer" value={restSeconds} shown={clock(restSeconds)} {...REST} onChange={(v) => set({ restSeconds: v })} />
        </Row>
        <Row title="Look">
          <Segmented label="Look" value={look} options={[['dark', 'Dark'], ['light', 'Light']]} onChange={(v) => set({ look: v })} />
        </Row>
        <Row title="Week starts on">
          <Segmented label="Week starts on" value={weekStart} options={[['monday', 'Monday'], ['sunday', 'Sunday']]} onChange={(v) => set({ weekStart: v })} />
        </Row>
      </List>
    </View>
  );
};

const YourData = () => {
  const { backup, restore, wipe, say } = useApp.getState();
  const [file, setFile] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const save = async () => {
    try {
      const day = new Date().toLocaleDateString('en-CA');
      if (await saveFile(`workout-logger-${day}.json`, await backup())) say('Backup file ready.');
    } catch {
      say('The backup file could not be made. Try again.');
    }
  };
  const replace = async () => {
    const text = file ?? '';
    setFile(null);
    say((await restore(text)) ?? 'Backup restored.');
  };
  const erase = async () => {
    setAsking(false);
    say((await wipe()) ? 'Everything is deleted.' : 'That did not work, so nothing was deleted. Try again.');
  };

  return (
    <View style={{ gap: 12 }}>
      <Text kind="heading" heading>Your data</Text>
      <List>
        <RowButton title="Save a backup file" note="Everything in the app, in one file" onPress={save} />
        <RowButton title="Restore from a backup file" note="Replaces what is in the app now" onPress={() => pickFile().then(setFile, () => say('That file could not be opened.'))} />
      </List>
      <Button title="Delete all my data" look="quiet" onPress={() => setAsking(true)} />
      <Confirm
        open={file !== null}
        title="Replace everything with this backup?"
        text="What is in the app now will be gone. Save a backup of it first if you might want it."
        no="Keep what I have"
        yes="Replace with the backup"
        onNo={() => setFile(null)}
        onYes={replace}
      />
      <Confirm
        open={asking}
        title="Delete all your data?"
        text="This removes everything you entered and your settings from this device. It cannot be undone."
        no="Keep my data"
        yes="Delete everything for good"
        onNo={() => setAsking(false)}
        onYes={erase}
      />
    </View>
  );
};

export default function Profile() {
  const update = useUpdate();
  const workouts = useApp((s) => s.workouts);
  const { units, weekStart } = useApp((s) => s.settings);
  const weeks = streak(workouts, Date.now(), weekStart);
  return (
    <Screen title="Profile">
      {update.ready ? (
        <Card>
          <Text kind="heading" heading>Update ready</Text>
          <Text>A new version of the app is ready. Your data stays.</Text>
          <Button title="Update now" look="main" onPress={update.apply} />
        </Card>
      ) : null}
      {workouts.length ? (
        <Stats
          items={[
            [workouts.length.toLocaleString('en-US'), workouts.length === 1 ? 'workout' : 'workouts'],
            [String(weeks), weeks === 1 ? 'week in a row' : 'weeks in a row'],
            [lifted(workouts.reduce((n, w) => n + volumeKg(w), 0), units), `${units} lifted`],
          ]}
        />
      ) : null}
      <Settings />
      <YourData />
      <View style={{ gap: 12 }}>
        <Text kind="heading" heading>Privacy and legal</Text>
        <List>
          {PAGES.map((p) => (
            <RowButton key={p.slug} title={p.title} href={{ pathname: '/legal/[page]', params: { page: p.slug } }} />
          ))}
        </List>
      </View>
      <Text kind="small" color="mute">Version {Constants.expoConfig?.version}</Text>
    </Screen>
  );
}
