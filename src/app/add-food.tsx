import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Chips, Field } from '@/components/Field';
import { FoodRow } from '@/components/FoodRow';
import { FoodSheet } from '@/components/FoodSheet';
import { Row } from '@/components/List';
import { gramsText, Macros, whole } from '@/components/Macros';
import { hideKeys, Screen, useBack } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { loadFoods } from '@/data/foods';
import { dayKey, fromKey } from '@/domain/days';
import { amountText, asFood, fromLabel, macros, matches, searchFoods, shortName, total, type Food, type Index } from '@/domain/foods';
import { dayText, plural } from '@/domain/format';
import { again, foodsAt, recentFoods, SLOTS, type SavedMeal, type Slot } from '@/domain/meals';
import { useApp } from '@/state/app';

const PAGE = 40;
type Tab = 'all' | 'recent' | 'meals' | 'mine';
const TABS = [['all', 'All'], ['recent', 'Recent'], ['meals', 'My meals'], ['mine', 'My foods']] as const;
const EMPTY: Record<Tab, string> = {
  all: '',
  recent: 'Foods you log show up here.',
  meals: 'Save a meal from its options menu and it shows up here.',
  mine: 'Foods you create show up here.',
};

/** An address can say anything, so a day that is wrong or has not come yet becomes today. */
const readDay = (raw: string | undefined): string => {
  const today = dayKey(Date.now());
  return raw && /^\d{4}-\d\d-\d\d$/.test(raw) && dayKey(fromKey(raw).getTime()) === raw && raw <= today ? raw : today;
};

export default function AddFood() {
  const router = useRouter();
  const goBack = useBack('/meals');
  const params = useLocalSearchParams<{ day?: string; slot?: string; show?: string }>();
  const [day] = useState(() => readDay(params.day));
  const slot: Slot = SLOTS.find((s) => s === params.slot) ?? 'snacks';
  const { meals, foods: own, savedMeals } = useApp();
  const { changeMeal, removeFood, removeSavedMeal, saveFood, saveMealAs, say } = useApp.getState();

  const [tab, setTab] = useState<Tab>(params.show === 'meals' ? 'meals' : 'all');
  const [text, setText] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [rest, setRest] = useState<Index | 'failed' | null>(null);
  const [open, setOpen] = useState<Food | null>(null);
  const [meal, setMeal] = useState<SavedMeal | null>(null);
  // Typing stays quick, and the list follows a moment later.
  const query = useDeferredValue(text);

  useEffect(() => {
    let here = true;
    loadFoods().then(
      (index) => here && setRest(index),
      () => here && setRest('failed'),
    );
    return () => {
      here = false;
    };
  }, []);

  const mine = useMemo(() => own.map(fromLabel), [own]);
  const recent = useMemo(() => recentFoods(meals), [meals]);
  const found = useMemo(() => {
    if (tab === 'all') return searchFoods(query, { own: mine, rest: rest === 'failed' ? null : rest });
    return (tab === 'recent' ? recent : mine).filter((f) => matches(f.name, query));
  }, [tab, query, mine, recent, rest]);
  const foundMeals = savedMeals.filter((m) => matches(m.name, query));
  const count = tab === 'meals' ? foundMeals.length : found.length;
  const typed = query.trim() !== '';

  const now = foodsAt(meals, day, slot);
  const sum = total(now);

  const add = (foods: Food[], name: string) => {
    // The total and the Done button would be behind the keyboard.
    hideKeys();
    const fresh = again(foods);
    const ids = new Set(fresh.map((f) => f.id));
    void changeMeal(day, slot, (l) => [...l, ...fresh]);
    say(`${shortName(name)} added.`, { title: 'Undo', run: () => void changeMeal(day, slot, (l) => l.filter((f) => !ids.has(f.id))) });
  };
  const ownOpen = open && own.find((f) => f.id === open.id);

  const status = () => {
    if (tab === 'all' && !typed) return `Common foods. Search to see all ${(13_552).toLocaleString('en-US')}.`;
    if (tab === 'all' && rest === null) return 'Searching the full list';
    if (tab === 'all' && rest === 'failed') return 'Only common foods loaded. Close the app and open it again to search the rest.';
    return plural(count, tab === 'meals' ? 'meal' : 'food');
  };

  return (
    <Screen
      title={`Add to ${slot}`}
      back="/meals"
      footer={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text kind="strong">{now.length ? `${whole(sum[0])} calories so far` : 'Nothing added yet'}</Text>
            <Text kind="small" color="mute">{now.length ? gramsText(sum) : dayText(fromKey(day).getTime(), Date.now())}</Text>
          </View>
          <Button title="Done" look="main" onPress={goBack} />
        </View>
      }>
      <View style={{ gap: 12 }}>
        <Field label="Search foods" hideLabel placeholder="Search foods" value={text} autoCorrect={false} autoCapitalize="none" inputMode="search" onChangeText={(t) => { setText(t); setShown(PAGE); }} />
        <Chips label="Which foods" options={TABS} value={tab} onChange={(t) => { setTab(t as Tab); setShown(PAGE); }} />
        <Text kind="small" color="mute" role="status" aria-live="polite">{status()}</Text>
        {count ? (
          <View>
            {tab === 'meals'
              ? foundMeals.slice(0, shown).map((m) => {
                  const t = total(m.foods);
                  return <FoodRow key={m.id} name={m.name} note={gramsText(t)} calories={whole(t[0])} onPress={() => { hideKeys(); setMeal(m); }} onAdd={() => add(m.foods, m.name)} />;
                })
              : found.slice(0, shown).map((x, i) => {
                  const f = asFood(x);
                  const m = macros(f);
                  return <FoodRow key={`${f.id} ${i}`} name={f.name} note={`${amountText(f)}, ${whole(m[1])} g protein`} calories={whole(m[0])} onPress={() => { hideKeys(); setOpen(f); }} onAdd={() => add([f], f.name)} />;
                })}
          </View>
        ) : (
          <Text>{typed || tab === 'all' ? 'No match. Try fewer words, or create your own food.' : EMPTY[tab]}</Text>
        )}
        {count > shown ? <Button title="Show more" onPress={() => setShown(shown + PAGE)} /> : null}
        <Button title="Create your own food" onPress={() => router.push({ pathname: '/own-food', params: { name: text.trim() } })} />
      </View>

      {open ? (
        <FoodSheet
          key={open.id}
          food={open}
          action={`Add to ${slot}`}
          onClose={() => setOpen(null)}
          onDone={(f) => {
            add([f], f.name);
            setOpen(null);
          }}>
          {ownOpen ? (
            <>
              <Button title="Edit this food" onPress={() => { setOpen(null); router.push({ pathname: '/own-food', params: { id: ownOpen.id } }); }} />
              <Button
                title="Remove from my foods"
                look="quiet"
                onPress={() => {
                  setOpen(null);
                  void removeFood(ownOpen.id);
                  say(`${shortName(ownOpen.name)} removed.`, { title: 'Undo', run: () => void saveFood(ownOpen) });
                }}
              />
            </>
          ) : null}
        </FoodSheet>
      ) : null}
      <Sheet open={!!meal} title={meal?.name ?? ''} onClose={() => setMeal(null)}>
        {meal ? (
          <>
            <Macros of={total(meal.foods)} />
            <View>{meal.foods.map((f) => <Row key={f.id} title={f.name} note={amountText(f)}><Text>{whole(macros(f)[0])}</Text></Row>)}</View>
            <Button title={`Add to ${slot}`} look="main" onPress={() => { add(meal.foods, meal.name); setMeal(null); }} />
            <Button
              title="Remove saved meal"
              onPress={() => {
                setMeal(null);
                void removeSavedMeal(meal.id);
                say(`${shortName(meal.name)} removed.`, { title: 'Undo', run: () => void saveMealAs(meal) });
              }}
            />
            <Button title="Close" onPress={() => setMeal(null)} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
