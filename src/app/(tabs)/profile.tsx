import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Confirm } from '@/components/Sheet';
import { Stepper } from '@/components/Field';
import { useBackup, useNow } from '@/components/hooks';
import { Icon } from '@/components/Icon';
import { Card, List, Row, RowButton } from '@/components/List';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Stats } from '@/components/Stats';
import { Text } from '@/components/Text';
import { PAGES } from '@/content/legal';
import { pickFile } from '@/data/files';
import { useUpdate } from '@/data/web-app';
import { lifted, onDay } from '@/domain/format';
import { ME } from '@/domain/records';
import { REST } from '@/domain/settings';
import { streak, volumeKg } from '@/domain/stats';
import { clock } from '@/domain/units';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';

/** The person's name and photo, which open the screen to change them. */
const Me = () => {
  const c = useColors();
  const name = useApp((s) => s.settings.name);
  const photo = useApp((s) => s.photos[ME]);
  return (
    <Link href="/edit-profile" asChild>
      <Pressable role="link">
        {({ pressed }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, opacity: pressed ? 0.7 : 1 }}>
            <Avatar name={name} photo={photo} size={64} />
            <View style={{ flex: 1 }}>
              <Text kind="label">{name || (photo ? 'Add your name' : 'Add your name and photo')}</Text>
              <Text kind="small" color="mute">{name ? 'Change your name or photo' : 'Only you see them'}</Text>
            </View>
            <Icon name="right" color={c.mute} />
          </View>
        )}
      </Pressable>
    </Link>
  );
};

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
  const { restore, wipe, say, set } = useApp.getState();
  const { remind, backedUp } = useApp((s) => s.settings);
  const save = useBackup();
  const now = useNow(60_000);
  const [file, setFile] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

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
        <RowButton title="Save a backup file" note={backedUp ? `Last saved ${onDay(backedUp, now)}` : 'Everything in the app, in one file'} onPress={save} />
        <Row title="Remind me">
          <Segmented label="Remind me to save a backup" value={remind} options={[['14', '2 weeks'], ['30', 'Monthly'], ['off', 'Off']]} onChange={(v) => set({ remind: v })} />
        </Row>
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
      <Me />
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
      <Text kind="small" color="mute">The Maine Fitness App, version {Constants.expoConfig?.version}</Text>
    </Screen>
  );
}
