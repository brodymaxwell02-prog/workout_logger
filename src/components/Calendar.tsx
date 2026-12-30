import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { dayKey, monthOf } from '@/domain/days';
import { plural } from '@/domain/format';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import { IconButton } from './Icon';
import { Text } from './Text';

/** Phones narrower than this need the whole width for seven days. */
export const NARROW = 360;

type Props = {
  now: number;
  /** The day the calendar opens at. */
  at?: number;
  /** Days to fill in, and what screen readers should say about them. */
  marked: Set<string>;
  mark: string;
  /** Which days can be tapped. */
  open: 'marked' | 'all';
  onDay(key: string): void;
  /** The space beside the calendar that it may use on the smallest phones, so days stay big enough to tap. */
  beside: number;
  /** The first day worth going back to. */
  first?: number;
};

/** One month, with days that can be tapped. Days that have not come yet cannot. */
export const Calendar = ({ now, at = now, marked, mark, open, onDay, beside, first }: Props) => {
  const c = useColors();
  const start = useApp((s) => s.settings.weekStart);
  const narrow = useWindowDimensions().width < NARROW;
  const [month, setMonth] = useState(() => new Date(new Date(at).getFullYear(), new Date(at).getMonth(), 1));
  const days = monthOf(month.getFullYear(), month.getMonth(), start);
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  const today = dayKey(now);
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const count = days.filter((d) => d && marked.has(dayKey(d.getTime()))).length;
  return (
    <View role="group" aria-label="Calendar" style={{ marginHorizontal: narrow ? -beside : 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: narrow ? 16 : 12 }}>
        <View style={{ flex: 1 }}>
          <Text kind="heading" heading aria-live="polite">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
          {open === 'marked' ? <Text kind="small" color="mute">{plural(count, 'day')} {mark}</Text> : null}
        </View>
        <IconButton name="left" label="Previous month" onPress={() => move(-1)} disabled={first !== undefined && month.getTime() <= first} />
        <IconButton name="right" label="Next month" onPress={() => move(1)} disabled={new Date(month.getFullYear(), month.getMonth() + 1, 1).getTime() > now} />
      </View>
      <View aria-hidden style={{ flexDirection: 'row', paddingVertical: 6 }}>
        {weeks[1]!.map((d) => <Text key={d!.getTime()} kind="small" color="mute" style={{ flex: 1, textAlign: 'center' }}>{d!.toLocaleDateString('en-US', { weekday: 'narrow' })}</Text>)}
      </View>
      {weeks.map((week, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {week.map((d, k) => {
            if (!d) return <View key={k} style={{ flex: 1 }} />;
            const key = dayKey(d.getTime());
            const on = marked.has(key);
            const face = (
              <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : 'transparent', borderWidth: 2, borderColor: key === today ? c.ink : 'transparent' }}>
                <Text kind="strong" color={on ? 'onAccent' : key > today ? 'mute' : 'ink'} style={{ fontSize: 15 }}>{d.getDate()}</Text>
              </View>
            );
            const cell = { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' } as const;
            if (key > today || (open === 'marked' && !on)) return <View key={k} style={cell}>{face}</View>;
            const label = `${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${key === today ? ', today' : ''}${on ? `, ${mark}` : ''}`;
            return <Pressable key={k} role="button" aria-label={label} onPress={() => onDay(key)} style={cell}>{face}</Pressable>;
          })}
        </View>
      ))}
    </View>
  );
};
