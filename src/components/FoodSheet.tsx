import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { FOOD_LIMITS, macros, stepAmount, switchUnit, type Food } from '@/domain/foods';
import { useColors } from '@/theme/colors';
import { Button } from './Button';
import { Chips, NumberBox } from './Field';
import { Macros } from './Macros';
import { Sheet } from './Sheet';
import { Text } from './Text';

type Props = {
  food: Food;
  /** What the main button says. */
  action: string;
  onDone(food: Food): void;
  onClose(): void;
  /** More buttons, under the main one. */
  children?: ReactNode;
};

/** Sets how much of a food was eaten, with the numbers following along. */
export const FoodSheet = ({ food: first, action, onDone, onClose, children }: Props) => {
  const c = useColors();
  const [food, setFood] = useState(first);
  // While the box is empty, there is no amount yet.
  const [empty, setEmpty] = useState(false);
  const [problem, setProblem] = useState(false);
  const put = (f: Food) => {
    setFood(f);
    setEmpty(false);
    setProblem(false);
  };
  const step = (sign: 1 | -1) => {
    const next = stepAmount(food, sign);
    const same = !empty && next.amount === food.amount;
    return (
      <Pressable role="button" aria-label={sign > 0 ? 'More' : 'Less'} disabled={same} onPress={() => put(empty ? food : next)} style={{ width: 56, height: 52, alignItems: 'center', justifyContent: 'center', opacity: same ? 0.4 : 1 }}>
        <Text kind="strong" style={{ fontSize: 24, lineHeight: 28 }}>{sign > 0 ? '+' : '\u2212'}</Text>
      </Pressable>
    );
  };
  return (
    <Sheet open title={food.name} onClose={onClose}>
      <Macros of={empty ? [0, 0, 0, 0] : macros(food)} />
      <View style={{ gap: 6 }}>
        <Text kind="small" color="mute">Amount</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.raised, borderRadius: 12 }}>
          {step(-1)}
          <View style={{ flex: 1 }}>
            <NumberBox label="Amount" plain value={empty ? null : food.amount} max={FOOD_LIMITS.amount} decimals={2} onChange={(n) => (n ? put({ ...food, amount: n }) : setEmpty(true))} />
          </View>
          {step(1)}
        </View>
      </View>
      <Chips label="Unit" wrap options={food.units.map(([label], i) => [String(i), label] as const)} value={String(food.unit)} onChange={(i) => put(switchUnit(food, Number(i)))} />
      {problem ? <Text role="alert" kind="strong" color="accentText">Enter how much it was.</Text> : null}
      <Button title={action} look="main" onPress={() => (empty ? setProblem(true) : onDone(food))} />
      {children}
      <Button title="Close" onPress={onClose} />
    </Sheet>
  );
};
