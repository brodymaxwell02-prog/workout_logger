import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Chips } from '@/components/Field';
import { useStart } from '@/components/hooks';
import { IconButton } from '@/components/Icon';
import { Card, List, RowButton } from '@/components/List';
import { Screen } from '@/components/Screen';
import { Confirm, Menu } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { plural } from '@/domain/format';
import { missingPresets, OWN_SPLIT, SPLITS, splitsOf, type Routine } from '@/domain/routines';
import { newId } from '@/domain/workout';
import { useApp } from '@/state/app';

const copyOf = (r: Routine, all: Routine[]): Routine => {
  const names = new Set(all.map((x) => x.name.toLowerCase()));
  let name = `${r.name} copy`;
  for (let n = 2; names.has(name.toLowerCase()); n++) name = `${r.name} copy ${n}`;
  return { ...r, id: `routine-${newId()}`, name, order: Date.now() };
};

export default function Routines() {
  const router = useRouter();
  const start = useStart();
  const { routines, settings, library } = useApp();
  const { set, say, saveRoutine, removeRoutine, bringBack } = useApp.getState();
  const splits = splitsOf(routines);
  const [picked, setPicked] = useState<string | null>(null);
  const split = [picked, settings.split].find((s) => s && splits.includes(s)) ?? splits[0]!;
  const [menu, setMenu] = useState<Routine | null>(null);
  const [removing, setRemoving] = useState<Routine | null>(null);
  const list = routines.filter((r) => r.split === split);
  const gone = missingPresets(routines, split);
  const note = SPLITS.find((s) => s.name === split)?.note;
  const follows = settings.split === split;

  return (
    <Screen title="Routines">
      <List>
        <RowButton title="Exercise library" note="970 exercises, and your own" href="/exercises" />
      </List>
      <View style={{ gap: 14 }}>
        <Chips label="Split" options={splits.map((s) => [s, s] as const)} value={split} onChange={setPicked} />
        {note ? <Text color="mute">{note}</Text> : null}
        {follows ? (
          <Text color="mute">You follow this split. Home suggests its next routine.</Text>
        ) : (
          <Button title="Follow this split" onPress={() => void set({ split })} />
        )}
        {list.map((r) => (
          <Card key={r.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -6, marginRight: -10 }}>
              <Text kind="heading" heading style={{ flex: 1 }}>{r.name}</Text>
              <IconButton name="dots" label={`Options for ${r.name}`} onPress={() => setMenu(r)} />
            </View>
            <Text color="mute">{r.exercises.map((x) => library.get(x.exercise, x.name).name).join(', ')}</Text>
            <Button title="Start" label={`Start ${r.name}`} look="main" onPress={() => start({ routine: r })} />
          </Card>
        ))}
        {list.length ? null : <Text>{split === OWN_SPLIT ? 'Routines you make will be here.' : 'No routines here.'}</Text>}
        <Button title="New routine" onPress={() => router.push({ pathname: '/routine', params: { split } })} />
        {gone.length ? (
          <Button
            title={gone.length === 1 ? `Bring back ${gone[0]!.name}` : `Bring back ${gone.length} ready-made routines`}
            look="quiet"
            onPress={async () => { if (await bringBack(gone.map((r) => r.id))) say(gone.length === 1 ? `${gone[0]!.name} is back.` : 'Your routines are back.'); }}
          />
        ) : null}
      </View>
      <Menu
        open={!!menu}
        title={menu ? `${menu.name}, ${plural(menu.exercises.length, 'exercise')}` : ''}
        onClose={() => setMenu(null)}
        items={
          menu
            ? [
                { title: 'Edit', onPress: () => router.push({ pathname: '/routine', params: { id: menu.id } }) },
                { title: 'Duplicate', onPress: async () => { if (await saveRoutine(copyOf(menu, routines))) say('Copied.'); } },
                { title: 'Remove routine', quiet: true, onPress: () => setRemoving(menu) },
              ]
            : []
        }
      />
      <Confirm
        open={!!removing}
        title={`Remove ${removing?.name}?`}
        text="It goes away from your routines. Workouts you did with it stay in your history."
        no="Keep it"
        yes="Remove routine and keep past workouts"
        onNo={() => setRemoving(null)}
        onYes={async () => {
          const { id } = removing!;
          setRemoving(null);
          if (await removeRoutine(id)) say('Routine removed.');
        }}
      />
    </Screen>
  );
}
