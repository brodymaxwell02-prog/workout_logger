import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Field, NumberBox } from '@/components/Field';
import { useDraft } from '@/components/hooks';
import { Screen, useBack } from '@/components/Screen';
import { Confirm } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { FOOD_LIMITS, readLabel, type LabelForm } from '@/domain/foods';
import { newId } from '@/domain/workout';
import { useApp } from '@/state/app';

const PARTS = [['protein', 'Protein, g'], ['carbs', 'Carbs, g'], ['fat', 'Fat, g'], ['calories', 'Calories']] as const;

/** Makes a food from the numbers on its label, or changes one. */
export default function OwnFoodScreen() {
  const params = useLocalSearchParams<{ id?: string; name?: string }>();
  const goBack = useBack('/add-food');
  const { foods, saveFood, say } = useApp.getState();
  // An address for a food that is gone makes a new one instead.
  const [old] = useState(() => foods.find((f) => f.id === params.id));
  const { draft: x, setDraft, dirty, close } = useDraft(
    `food ${old?.id}`,
    (): LabelForm =>
      old
        ? { name: old.name, calories: old.label[0], protein: old.label[1], carbs: old.label[2], fat: old.label[3], serving: old.serving }
        : { name: (params.name ?? '').slice(0, FOOD_LIMITS.name), protein: null, carbs: null, fat: null, calories: null, serving: null },
    old ? { pathname: '/own-food', params: { id: old.id } } : '/own-food',
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const change = (patch: Partial<LabelForm>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setProblem(null);
  };
  const box = (key: Exclude<keyof LabelForm, 'name'>, label: string, half?: boolean) => (
    <View key={key} style={{ gap: 6, ...(half ? { flexGrow: 1, flexBasis: '40%' } : null) }}>
      <Text kind="small" color="mute">{label}</Text>
      <NumberBox label={label} value={x[key]} max={FOOD_LIMITS.label} decimals={2} onChange={(v) => change({ [key]: v })} />
    </View>
  );
  const save = async () => {
    const r = readLabel(x, foods.filter((f) => f.id !== old?.id).map((f) => f.name));
    if ('problem' in r) return setProblem(r.problem);
    const name = x.name.trim();
    if (!(await saveFood({ id: old?.id ?? `food-${newId()}`, name, label: r.label, serving: x.serving }))) return setProblem('That did not save. Try again.');
    close();
    say(old ? 'Food saved. Days you already logged stay the same.' : `${name} saved. Find it under My foods.`);
    goBack();
  };
  return (
    <Screen
      title={old ? 'Edit food' : 'Create food'}
      back="/add-food"
      onBack={() => (dirty ? setAsking(true) : goBack())}
      footer={
        <>
          {problem ? <Text role="alert" kind="strong" color="accentText">{problem}</Text> : null}
          <Button title="Save food" look="main" onPress={save} />
        </>
      }>
      <Text color="mute">Copy the numbers for one serving from the label.</Text>
      <Field label="Name" placeholder="Such as Protein bar" value={x.name} maxLength={FOOD_LIMITS.name} onChangeText={(name) => change({ name })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{PARTS.map(([key, label]) => box(key, label, true))}</View>
      <Text kind="small" color="mute">Leave calories empty to work them out from the rest.</Text>
      {box('serving', 'Weight of one serving in grams, if you know it')}
      <Text kind="small" color="mute">With the weight, you can also log this food in grams or ounces.</Text>
      <Confirm
        open={asking}
        title="Leave without saving?"
        text="What you typed about this food will be gone."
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
