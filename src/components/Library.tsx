import { Link } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EQUIPMENT, MUSCLES, search, type Exercise } from '@/domain/library';
import { plural } from '@/domain/format';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import { Button } from './Button';
import { Chips, Field } from './Field';
import { Gear } from './Gear';
import { Icon } from './Icon';
import { OwnForm } from './OwnForm';
import { KEYBOARD } from './Screen';
import { useReducedMotion } from './Sheet';
import { Text } from './Text';

const PAGE = 40;

type ListProps = {
  /** When picking, the ids picked so far. Without it, each row opens the exercise. */
  picked?: string[];
  onPick?(x: Exercise): void;
  onNew(): void;
};

export const LibraryList = ({ picked, onPick, onNew }: ListProps) => {
  const c = useColors();
  const library = useApp((s) => s.library);
  const [text, setText] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [shown, setShown] = useState(PAGE);
  // Typing stays quick, and the list follows a moment later.
  const query = useDeferredValue(text);
  const found = useMemo(
    () => search(library, { text: query, muscle: muscle === 'mine' ? null : muscle, mine: muscle === 'mine', equipment }),
    [library, query, muscle, equipment],
  );
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setShown(PAGE);
  };
  const muscles = [['', 'All'], ['mine', 'My exercises'], ...MUSCLES.map((m) => [m, m] as const)] as const;
  const gear = [['', 'Any equipment'], ...EQUIPMENT.map((e) => [e, e] as const)] as const;

  return (
    <View style={{ gap: 12 }}>
      <Field label="Search exercises" hideLabel placeholder="Search exercises" value={text} onChangeText={change(setText)} autoCorrect={false} autoCapitalize="none" inputMode="search" />
      <Chips label="Muscle" options={muscles} value={muscle} onChange={change(setMuscle)} />
      <Chips label="Equipment" options={gear} value={equipment} onChange={change(setEquipment)} />
      <Text kind="small" color="mute" role="status" aria-live="polite">{plural(found.length, 'exercise')}</Text>
      {found.length ? (
        <View>
          {found.slice(0, shown).map((x) => {
            const on = picked?.includes(x.id);
            const row = (
              <Pressable
                role={onPick ? 'button' : 'link'}
                {...(onPick ? { 'aria-pressed': on } : {})}
                accessibilityState={{ selected: !!on }}
                onPress={onPick ? () => onPick(x) : undefined}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 72, borderTopWidth: 1, borderColor: c.line }}>
                  <Gear exercise={x} />
                  <View style={{ flex: 1 }}>
                    <Text kind="strong">{x.name}</Text>
                    <Text kind="small" color="mute">{x.muscle}, {x.equipment.toLowerCase()}{x.own ? ', yours' : ''}</Text>
                  </View>
                  {onPick ? (
                    <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: on ? c.accent : c.mute, backgroundColor: on ? c.accent : 'transparent' }}>
                      {on ? <Icon name="check" color={c.onAccent} size={16} /> : null}
                    </View>
                  ) : (
                    <Icon name="right" color={c.mute} />
                  )}
                </View>
              </Pressable>
            );
            return onPick ? (
              <View key={x.id}>{row}</View>
            ) : (
              <Link key={x.id} href={{ pathname: '/exercise', params: { id: x.id } }} asChild>{row}</Link>
            );
          })}
        </View>
      ) : (
        <Text>{muscle === 'mine' && !query ? 'You have not made any exercises yet.' : 'Nothing matches. Try fewer words or another filter, or make your own.'}</Text>
      )}
      {found.length > shown ? <Button title="Show more" onPress={() => setShown(shown + PAGE)} /> : null}
      <Button title="Create your own exercise" onPress={onNew} />
    </View>
  );
};

/** The library on top of a workout or routine, so neither is left. */
export const LibraryPicker = ({ open, onAdd, onClose }: { open: boolean; onAdd(list: Exercise[]): void; onClose(): void }) => {
  const c = useColors();
  const still = useReducedMotion();
  const close = () => onClose();
  return (
    <Modal visible={open} animationType={still ? 'none' : 'slide'} onRequestClose={close} aria-label="Add exercises">
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center' }}>{open ? <Picker onAdd={onAdd} onClose={close} /> : null}</View>
    </Modal>
  );
};

const Picker = ({ onAdd, onClose }: { onAdd(list: Exercise[]): void; onClose(): void }) => {
  const c = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const [picked, setPicked] = useState<Exercise[]>([]);
  const [making, setMaking] = useState(false);
  const toggle = (x: Exercise) => {
    // The button that adds them would be behind the keyboard.
    if (Platform.OS !== 'web') Keyboard.dismiss();
    setPicked((list) => (list.some((y) => y.id === x.id) ? list.filter((y) => y.id !== x.id) : [...list, x]));
  };
  return (
    <View style={{ flex: 1, width: '100%', maxWidth: 560 }}>
      <View style={{ paddingTop: top + 8, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text kind="heading" heading style={{ flex: 1 }}>{making ? 'New exercise' : 'Add exercises'}</Text>
        <Button title={making ? 'Back' : 'Close'} onPress={making ? () => setMaking(false) : onClose} />
      </View>
      <ScrollView style={{ flex: 1 }} {...KEYBOARD} contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 28 }}>
        {making ? (
          <OwnForm
            id={null}
            inside
            onDone={(id) => {
              setMaking(false);
              toggle(useApp.getState().library.get(id, ''));
            }}
          />
        ) : null}
        {/* Hidden instead of removed, so the search is still there after making an exercise. */}
        <View style={making ? { display: 'none' } : null}>
          <LibraryList picked={picked.map((x) => x.id)} onPick={toggle} onNew={() => setMaking(true)} />
        </View>
      </ScrollView>
      {picked.length && !making ? (
        <View style={{ padding: 12, paddingBottom: Math.max(12, bottom), backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line }}>
          <Button title={`Add ${plural(picked.length, 'exercise')}`} look="main" onPress={() => onAdd(picked)} />
        </View>
      ) : null}
    </View>
  );
};
