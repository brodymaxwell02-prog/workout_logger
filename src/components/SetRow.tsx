import { useMemo, useRef } from 'react';
import { Animated, PanResponder, Pressable, View } from 'react-native';
import { setText } from '@/domain/format';
import { inUnit, type Unit } from '@/domain/units';
import { LIMITS, type SetType, type WSet } from '@/domain/workout';
import { useColors } from '@/theme/colors';
import { NumberBox } from './Field';
import { Icon } from './Icon';
import { Text } from './Text';

export const TYPES: Record<SetType, { letter: string; title: string }> = {
  normal: { letter: '', title: 'Normal' },
  warmup: { letter: 'W', title: 'Warm-up' },
  drop: { letter: 'D', title: 'Drop set' },
  failure: { letter: 'F', title: 'To failure' },
  amrap: { letter: 'A', title: 'As many reps as possible' },
};

/** Widths of the columns, shared with the headings above them. */
export const COL = { set: 44, weight: 66, reps: 54, check: 44, gap: 6 };

type Props = {
  set: WSet;
  /** What the first column shows: its number, or the letter of its type. */
  mark: string;
  name: string;
  hold: boolean;
  unit: Unit;
  previous: WSet | undefined;
  onEdit(patch: { weight?: number | null; reps?: number | null }): void;
  /** Without it there is no check, for a workout that is already over. */
  onCheck?(): void;
  onMenu(): void;
  onRemove(): void;
};

const FAR = 90;

export const SetRow = ({ set, mark, name, hold, unit, previous, onEdit, onCheck, onMenu, onRemove }: Props) => {
  const c = useColors();
  const x = useRef(new Animated.Value(0)).current;
  const remove = useRef(onRemove);
  remove.current = onRemove;
  // A mouse also sends a click when it lets go after dragging. That one is not meant as a tap.
  const dragged = useRef(false);
  const dropped = () => void setTimeout(() => (dragged.current = false), 50);
  const tap = (run: () => void) => () => void (dragged.current || run());
  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only a clearly sideways move to the left, so scrolling and tapping still work.
        onMoveShouldSetPanResponderCapture: (_, g) => g.dx < -12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.8,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => void (dragged.current = true),
        onPanResponderMove: (_, g) => x.setValue(Math.min(0, g.dx)),
        onPanResponderRelease: (_, g) => {
          dropped();
          if (g.dx < -FAR) remove.current();
          else Animated.timing(x, { toValue: 0, duration: 140, useNativeDriver: false }).start();
        },
        onPanResponderTerminate: () => {
          dropped();
          x.setValue(0);
        },
      }),
    [x],
  );
  const label = `${name}, set ${mark}`;
  const done = set.done && !!onCheck;
  const faint = !!onCheck && !set.touched && !set.done;
  return (
    <View style={{ overflow: 'hidden', borderRadius: 10 }}>
      <View aria-hidden style={{ position: 'absolute', top: 0, right: 0, bottom: 0, justifyContent: 'center', paddingRight: 14 }}>
        <Text kind="small" color="mute">Remove</Text>
      </View>
      <Animated.View
        {...pan.panHandlers}
        // `pan-y` leaves scrolling to the browser and sideways moves to this row.
        style={[{ transform: [{ translateX: x }], flexDirection: 'row', alignItems: 'center', gap: COL.gap, paddingVertical: 3, backgroundColor: done ? c.done : c.card, borderRadius: 10 }, { touchAction: 'pan-y' } as object]}>
        <Pressable role="button" aria-label={`${label}, options`} onPress={tap(onMenu)} style={{ width: COL.set, height: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Text kind="strong" color={set.type === 'normal' ? 'ink' : 'accentText'}>{mark}</Text>
        </Pressable>
        <Text kind="small" color="mute" style={{ flex: 1, fontSize: 13, lineHeight: 17 }}>{previous ? setText(previous, unit, hold) : '-'}</Text>
        <View style={{ width: COL.weight }}>
          <NumberBox label={`${label}, weight in ${unit}`} value={inUnit(set, unit)} max={LIMITS.weight} decimals={2} faint={faint} plain={done} onChange={(weight) => onEdit({ weight })} />
        </View>
        <View style={{ width: COL.reps }}>
          <NumberBox label={`${label}, ${hold ? 'seconds' : 'reps'}`} value={set.reps} max={LIMITS.reps} faint={faint} plain={done} onChange={(reps) => onEdit({ reps })} />
        </View>
        {onCheck ? (
          <Pressable
            role="checkbox"
            aria-label={`${label}, done`}
            aria-checked={set.done}
            onPress={tap(onCheck)}
            // Browsers only press buttons with the space bar, and this is a checkbox.
            {...({ onKeyDown: (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); onCheck(); } } } as object)}
            style={{ width: COL.check, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: set.done ? c.accent : c.raised }}>
              <Icon name="check" color={set.done ? c.onAccent : c.mute} size={21} />
            </View>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
};
