import { useState } from 'react';
import { View } from 'react-native';
import { caloriesOf, type Goals } from '@/domain/meals';
import { GOAL_MAX } from '@/domain/settings';
import { Button } from './Button';
import { NumberBox } from './Field';
import { whole } from './Macros';
import { Sheet } from './Sheet';
import { Text } from './Text';

const PARTS = [['protein', 'Protein, g'], ['carbs', 'Carbs, g'], ['fat', 'Fat, g']] as const;

/** Daily goals. The app suggests no numbers, because the right ones depend on the person. */
export const GoalSheet = ({ goals, onSave, onClose }: { goals: Goals | null; onSave(goals: Goals | null): void; onClose(): void }) => {
  const [g, setG] = useState<Record<keyof Goals, number | null>>(goals ?? { protein: null, carbs: null, fat: null });
  const [problem, setProblem] = useState(false);
  const all: Goals = { protein: g.protein ?? 0, carbs: g.carbs ?? 0, fat: g.fat ?? 0 };
  const calories = caloriesOf(all);
  return (
    <Sheet open title="Daily goals" onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {PARTS.map(([key, label]) => (
          <View key={key} style={{ flex: 1, gap: 6 }}>
            <Text kind="small" color="mute">{label}</Text>
            <NumberBox label={label} value={g[key]} max={GOAL_MAX} onChange={(v) => { setG((old) => ({ ...old, [key]: v })); setProblem(false); }} />
          </View>
        ))}
      </View>
      <Text role="status" aria-live="polite">
        {calories ? `That adds up to ${whole(calories)} calories a day.` : 'Calories are worked out from these.'}
        {calories && calories < 1200 ? ' That is very low for most adults. Talk to a doctor before eating this little.' : ''}
      </Text>
      <Text kind="small" color="mute">These are your own targets, not medical advice. Ask a doctor or dietitian what is right for you.</Text>
      {problem ? <Text role="alert" kind="strong" color="accentText">Fill in at least one goal.</Text> : null}
      <Button title="Save goals" look="main" onPress={() => (calories ? onSave(all) : setProblem(true))} />
      {goals ? <Button title="Turn goals off" onPress={() => onSave(null)} /> : null}
      <Button title="Close" onPress={onClose} />
    </Sheet>
  );
};
