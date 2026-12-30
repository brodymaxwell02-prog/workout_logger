import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Bars } from '@/components/Bars';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { FoodRow } from '@/components/FoodRow';
import { FoodSheet } from '@/components/FoodSheet';
import { GoalSheet } from '@/components/GoalSheet';
import { useNow } from '@/components/hooks';
import { IconButton } from '@/components/Icon';
import { Card } from '@/components/List';
import { gramsText, Macros, whole } from '@/components/Macros';
import { Screen } from '@/components/Screen';
import { Menu, Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { addDays, dayKey, fromKey } from '@/domain/days';
import { amountText, FOOD_LIMITS, macros, shortName, total, type Food } from '@/domain/foods';
import { dayText, plural } from '@/domain/format';
import { again, average, caloriesOf, foodsAt, foodsOn, SLOT_NAMES, SLOTS, type Slot } from '@/domain/meals';
import { newId } from '@/domain/workout';
import { useApp } from '@/state/app';

export default function MealsTab() {
  const router = useRouter();
  const meals = useApp((s) => s.meals);
  const goals = useApp((s) => s.settings.goals);
  const { changeMeal, say, set } = useApp.getState();
  const now = useNow(60_000);
  const today = dayKey(now);
  // Null follows today, also when midnight passes with the app open.
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && picked < today ? picked : today;
  const move = (by: number) => setPicked(addDays(day, by));

  const [editing, setEditing] = useState<{ slot: Slot; food: Food } | null>(null);
  const [menu, setMenu] = useState<Slot | null>(null);
  const [saving, setSaving] = useState<Slot | null>(null);
  const [setting, setSetting] = useState(false);

  const sum = total(foodsOn(meals, day));
  const goal = goals ? Math.round(caloriesOf(goals)) : 0;
  const left = goal - Math.round(sum[0]);
  const lately = average(meals, today);

  const add = (slot: Slot, show?: 'meals') => router.push({ pathname: '/add-food', params: { day, slot, ...(show ? { show } : {}) } });
  const remove = (slot: Slot, food: Food) => {
    const at = foodsAt(meals, day, slot).findIndex((f) => f.id === food.id);
    void changeMeal(day, slot, (l) => l.filter((f) => f.id !== food.id));
    say(`${shortName(food.name)} removed.`, { title: 'Undo', run: () => void changeMeal(day, slot, (l) => [...l.slice(0, at), food, ...l.slice(at)]) });
  };
  const clear = (slot: Slot) => {
    const old = foodsAt(meals, day, slot);
    void changeMeal(day, slot, () => []);
    say(`${plural(old.length, 'food')} removed from ${slot}.`, { title: 'Undo', run: () => void changeMeal(day, slot, (l) => [...old, ...l]) });
  };
  const copy = (slot: Slot, before: Food[]) => {
    const added = again(before);
    const ids = new Set(added.map((f) => f.id));
    void changeMeal(day, slot, (l) => [...l, ...added]);
    say(`${plural(added.length, 'food')} copied to ${slot}.`, { title: 'Undo', run: () => void changeMeal(day, slot, (l) => l.filter((f) => !ids.has(f.id))) });
  };
  const menuFor = (slot: Slot) => {
    const some = foodsAt(meals, day, slot).length > 0;
    const before = foodsAt(meals, addDays(day, -1), slot);
    return [
      ...(some ? [{ title: 'Save as a meal', onPress: () => setSaving(slot) }] : []),
      ...(before.length ? [{ title: 'Copy from the day before', onPress: () => copy(slot, before) }] : []),
      { title: 'Add a saved meal', onPress: () => add(slot, 'meals') },
      ...(some ? [{ title: 'Remove all foods', quiet: true, onPress: () => clear(slot) }] : []),
    ];
  };

  return (
    <Screen title="Meals">
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -10, marginHorizontal: -10 }}>
        <IconButton name="left" label="Previous day" onPress={() => move(-1)} />
        <Text kind="heading" heading aria-live="polite" style={{ flex: 1, textAlign: 'center' }}>{dayText(fromKey(day).getTime(), now)}</Text>
        <IconButton name="right" label="Next day" disabled={day === today} onPress={() => move(1)} />
      </View>

      <Card gap={14}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text kind="title">{whole(sum[0])}</Text>
            <Text kind="small" color="mute">
              {goals ? `of ${whole(goal)} calories, ${left < 0 ? `${whole(-left)} over` : `${whole(left)} left`}` : 'calories'}
            </Text>
          </View>
          <Button title={goals ? 'Goals' : 'Set goals'} onPress={() => setSetting(true)} />
        </View>
        {goals ? (
          <Bars
            label="Goals"
            items={(['protein', 'carbs', 'fat'] as const).map((key, i) => ({
              name: ['Protein', 'Carbs', 'Fat'][i]!,
              value: sum[i + 1]!,
              shown: `${whole(sum[i + 1]!)} / ${whole(goals[key])} g`,
              full: Math.max(goals[key], 1),
            }))}
          />
        ) : (
          <Text kind="small" color="mute">{gramsText(sum)}</Text>
        )}
      </Card>

      {SLOTS.map((slot) => {
        const foods = foodsAt(meals, day, slot);
        const part = total(foods);
        return (
          <Card key={slot} gap={10}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: -10, marginVertical: -4 }}>
              <View style={{ flex: 1 }}>
                <Text kind="heading" heading>{SLOT_NAMES[slot]}</Text>
                <Text kind="small" color="mute">{foods.length ? gramsText(part) : 'Nothing logged yet'}</Text>
              </View>
              {foods.length ? <Text kind="heading">{whole(part[0])} cal</Text> : null}
              <IconButton name="dots" label={`Options for ${slot}`} onPress={() => setMenu(slot)} />
            </View>
            {foods.length ? (
              <View>
                {foods.map((f) => <FoodRow key={f.id} name={f.name} note={amountText(f)} calories={whole(macros(f)[0])} onPress={() => setEditing({ slot, food: f })} />)}
              </View>
            ) : null}
            <Button title="Add food" label={`Add food to ${slot}`} onPress={() => add(slot)} />
          </Card>
        );
      })}

      {lately ? (
        <Card>
          <View>
            <Text kind="heading" heading>Daily average</Text>
            <Text kind="small" color="mute">Last 7 days, {plural(lately.days, 'day')} with food logged</Text>
          </View>
          <Macros of={lately.macros} />
        </Card>
      ) : null}
      <Text kind="small" color="mute">Nutrition data from USDA FoodData Central.</Text>

      {editing ? (
        <FoodSheet
          key={editing.food.id}
          food={editing.food}
          action="Save"
          onClose={() => setEditing(null)}
          onDone={(food) => {
            void changeMeal(day, editing.slot, (l) => l.map((f) => (f.id === food.id ? food : f)));
            setEditing(null);
          }}>
          <Button
            title="Remove from meal"
            onPress={() => {
              remove(editing.slot, editing.food);
              setEditing(null);
            }}
          />
        </FoodSheet>
      ) : null}
      <Menu open={!!menu} title={menu ? SLOT_NAMES[menu] : ''} items={menu ? menuFor(menu) : []} onClose={() => setMenu(null)} />
      {saving ? <NameMeal foods={foodsAt(meals, day, saving)} onClose={() => setSaving(null)} /> : null}
      {setting ? (
        <GoalSheet
          goals={goals}
          onClose={() => setSetting(false)}
          onSave={(next) => {
            void set({ goals: next });
            setSetting(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

const NameMeal = ({ foods, onClose }: { foods: Food[]; onClose(): void }) => {
  const { savedMeals, saveMealAs, say } = useApp.getState();
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const save = async () => {
    const n = name.trim();
    if (!n) return setProblem('Give the meal a name.');
    if (savedMeals.some((m) => m.name.toLowerCase() === n.toLowerCase())) return setProblem('You already have a meal with that name.');
    if (!(await saveMealAs({ id: `meal-${newId()}`, name: n, foods }))) return setProblem('That did not save. Try again.');
    onClose();
    say(`${n} saved. Find it under My meals.`);
  };
  return (
    <Sheet open title="Save as a meal" onClose={onClose}>
      <Macros of={total(foods)} />
      <Field label="Meal name" placeholder="Such as Usual breakfast" value={name} maxLength={FOOD_LIMITS.name} onChangeText={(t) => { setName(t); setProblem(null); }} />
      {problem ? <Text role="alert" kind="strong" color="accentText">{problem}</Text> : null}
      <Button title="Save meal" look="main" onPress={save} />
      <Button title="Close" onPress={onClose} />
    </Sheet>
  );
};
