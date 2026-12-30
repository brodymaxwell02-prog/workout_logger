import { Link, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import type { Hit } from '@/domain/bests';
import { BEST, bestText, onDay, plural } from '@/domain/format';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import { Gear } from './Gear';
import { Icon } from './Icon';
import { useReducedMotion } from './Sheet';
import { Text } from './Text';

/** One record: the exercise, what was done, and which kind of record it is. */
export const RecordRow = ({ hit, href }: { hit: Hit; href: Href }) => {
  const c = useColors();
  const library = useApp((s) => s.library);
  const unit = useApp((s) => s.settings.units);
  return (
    <Link href={href} asChild>
      <Pressable role="link">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
          {hit.exercise === null ? (
            <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: c.done, alignItems: 'center', justifyContent: 'center' }}><Icon name="trophy" color={c.accentText} size={28} /></View>
          ) : (
            <Gear exercise={library.get(hit.exercise, hit.name)} />
          )}
          <View style={{ flex: 1 }}>
            <Text kind="small" color="mute">{hit.exercise === null ? 'Whole workout' : library.get(hit.exercise, hit.name).name}</Text>
            <Text kind="heading">{bestText(hit.best, unit)}</Text>
            <Text kind="small" color="mute">{BEST[hit.best.kind]}, {onDay(hit.best.at, Date.now())}</Text>
          </View>
          <Icon name="right" color={c.mute} />
        </View>
      </Pressable>
    </Link>
  );
};

/** The records a workout set. Right after finishing, it pops in. */
export const NewRecords = ({ hits, fresh }: { hits: Hit[]; fresh: boolean }) => {
  const c = useColors();
  const library = useApp((s) => s.library);
  const unit = useApp((s) => s.settings.units);
  const still = useReducedMotion();
  const pop = useRef(new Animated.Value(fresh ? 0 : 1)).current;
  useEffect(() => {
    if (still) pop.setValue(1);
    else Animated.spring(pop, { toValue: 1, friction: 6, tension: 60, useNativeDriver: false }).start();
  }, [pop, still]);
  return (
    <Animated.View
      style={{ backgroundColor: c.done, borderRadius: 18, padding: 16, gap: 12, opacity: pop.interpolate({ inputRange: [0, 0.6], outputRange: [0.2, 1], extrapolate: 'clamp' }), transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="trophy" color={c.accentText} size={26} />
        <Text kind="heading" heading>{fresh ? plural(hits.length, 'new record') : plural(hits.length, 'record')}</Text>
      </View>
      {hits.map((h) => (
        <View key={`${h.exercise} ${h.best.kind}`}>
          <Text kind="strong">{bestText(h.best, unit)}</Text>
          <Text kind="small">{BEST[h.best.kind]}{h.exercise === null ? '' : `, ${library.get(h.exercise, h.name).name}`}</Text>
        </View>
      ))}
    </Animated.View>
  );
};
