import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { useDraft } from '@/components/hooks';
import { Screen, useBack } from '@/components/Screen';
import { Confirm } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { pickPhoto } from '@/data/photo';
import { ME } from '@/domain/records';
import { NAME_MAX } from '@/domain/settings';
import { useApp } from '@/state/app';

export default function EditProfile() {
  const goBack = useBack('/profile');
  const { settings, photos, saveProfile } = useApp.getState();
  const { draft, setDraft, dirty, close } = useDraft('profile', () => ({ name: settings.name, photo: photos[ME] ?? null }), '/edit-profile');
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const choose = async () => {
    try {
      const photo = await pickPhoto();
      if (!photo) return;
      setDraft((d) => ({ ...d, photo }));
      setProblem(null);
    } catch {
      setProblem('That photo could not be opened. Try another one.');
    }
  };
  const save = async () => {
    if (!(await saveProfile(draft.name, draft.photo))) return setProblem('That did not save. Try again.');
    close();
    goBack();
  };
  return (
    <Screen
      title="Your profile"
      back="/profile"
      onBack={() => (dirty ? setAsking(true) : goBack())}
      footer={
        <>
          {problem ? <Text role="alert" kind="strong" color="accentText">{problem}</Text> : null}
          <Button title="Save" look="main" onPress={save} />
        </>
      }>
      <View style={{ alignItems: 'center' }}>
        <Avatar name={draft.name} photo={draft.photo} size={128} />
      </View>
      <View style={{ gap: 4 }}>
        <Button title={draft.photo ? 'Change photo' : 'Add a photo'} onPress={choose} />
        {draft.photo ? <Button title="Remove photo" look="quiet" onPress={() => setDraft((d) => ({ ...d, photo: null }))} /> : null}
      </View>
      <Field label="Name" value={draft.name} maxLength={NAME_MAX} autoComplete="given-name" onChangeText={(name) => setDraft((d) => ({ ...d, name }))} />
      <Text kind="small" color="mute">Both are optional. They stay on this device and in the backup files you save.</Text>
      <Confirm
        open={asking}
        title="Leave without saving?"
        text="Your changes to your name and photo will be gone."
        no="Keep editing"
        yes="Discard changes"
        onNo={() => setAsking(false)}
        onYes={() => {
          setAsking(false);
          close();
          goBack();
        }}
      />
    </Screen>
  );
}
