import { useState } from 'react';
import { Image, View } from 'react-native';
import { pickPhoto } from '@/data/photo';
import { EQUIPMENT, MUSCLES, nameProblem, type OwnExercise } from '@/domain/library';
import { LIMITS, newId } from '@/domain/workout';
import { useApp } from '@/state/app';
import { Button } from './Button';
import { Chips, Field } from './Field';
import { useDraft } from './hooks';
import { Text } from './Text';

/** Makes or changes one of the person's own exercises. */
export const OwnForm = ({ id, inside, onDone }: { id: string | null; inside?: boolean; onDone(id: string): void }) => {
  const { own, photos, library, saveOwn } = useApp.getState();
  const old = own.find((x) => x.id === id);
  const { draft, setDraft, close } = useDraft(
    `exercise ${id}`,
    (): { x: OwnExercise; photo: string | null } => ({
      x: old ?? { id: `own-${newId()}`, name: '', muscle: 'Chest', equipment: 'Machine', notes: '', removed: false },
      photo: (id && photos[id]) || null,
    }),
    inside ? null : id ? { pathname: '/own-exercise', params: { id } } : '/own-exercise',
  );
  const { x, photo } = draft;
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<OwnExercise>) => setDraft((d) => ({ ...d, x: { ...d.x, ...patch } }));

  const choose = async () => {
    try {
      const picked = await pickPhoto();
      if (picked) setDraft((d) => ({ ...d, photo: picked }));
    } catch {
      setProblem('That photo could not be opened. Try another one.');
    }
  };
  const save = async () => {
    const wrong = nameProblem(library, x.name, id);
    if (wrong) return setProblem(wrong);
    setSaving(true);
    if (await saveOwn({ ...x, name: x.name.trim(), notes: x.notes.trim() }, photo)) {
      close();
      onDone(x.id);
    } else {
      setSaving(false);
      setProblem('That did not save. Try again.');
    }
  };
  const options = (list: readonly string[]) => list.map((v) => [v, v] as const);

  return (
    <View style={{ gap: 18 }}>
      <Field label="Name" value={x.name} maxLength={LIMITS.name} onChangeText={(name) => { set({ name }); setProblem(null); }} />
      <View style={{ gap: 6 }}>
        <Text kind="small" color="mute">Muscle</Text>
        <Chips label="Muscle" wrap options={options(MUSCLES)} value={x.muscle} onChange={(muscle) => set({ muscle })} />
      </View>
      <View style={{ gap: 6 }}>
        <Text kind="small" color="mute">Equipment</Text>
        <Chips label="Equipment" wrap options={options(EQUIPMENT)} value={x.equipment} onChange={(equipment) => set({ equipment })} />
      </View>
      <View style={{ gap: 8 }}>
        <Text kind="small" color="mute">Photo of the machine</Text>
        {photo ? <Image source={{ uri: photo }} aria-label="Your photo" resizeMode="cover" style={{ width: '100%', height: 200, borderRadius: 18 }} /> : null}
        <Button title={photo ? 'Change photo' : 'Add a photo'} onPress={choose} />
        {photo ? <Button title="Remove photo" look="quiet" onPress={() => setDraft((d) => ({ ...d, photo: null }))} /> : null}
        <Text kind="small" color="mute">Photos stay on this phone. Keep other people at the gym out of them.</Text>
      </View>
      <Field label="Setup notes, such as seat height" value={x.notes} maxLength={LIMITS.note} multiline onChangeText={(notes) => set({ notes })} />
      {problem ? <Text role="alert" color="accentText" kind="strong">{problem}</Text> : null}
      <Button title="Save exercise" look="main" onPress={save} disabled={saving} />
    </View>
  );
};
