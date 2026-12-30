import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { ticks } from '@/domain/progress';
import { fromKg, type Unit } from '@/domain/units';
import { useColors } from '@/theme/colors';
import { Button } from './Button';
import { Text } from './Text';

export type ChartPoint = { at: number; title: string; value: number };
type Props = {
  /** What is shown, for screen readers. */
  label: string;
  kind: 'line' | 'bar';
  /** Oldest first. */
  points: ChartPoint[];
  show(value: number): string;
  /** For things that only come in whole numbers, such as reps. */
  whole?: boolean;
  /** Set when the values are kilograms, so the side of the chart has round numbers in this unit. */
  unit?: Unit;
};

const HEIGHT = 170;
const BOTTOM = 24;
const LEFT = 46;
const LIST = 30;

const short = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : n.toLocaleString('en-US'));
const day = (t: number, year: boolean) => new Date(t).toLocaleDateString('en-US', year ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' });

/** A bar with a rounded top that stands on the bottom line. */
const bar = (x: number, y: number, w: number, base: number) => {
  const r = Math.min(4, w / 2, base - y);
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z`;
};

/** One set of numbers over time. Drag, hover or use the arrow keys to read any point, or show them all as a list. */
export const Chart = ({ label, kind, points, show, whole, unit }: Props) => {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const [listed, setListed] = useState(false);
  const [rows, setRows] = useState(LIST);
  const last = points.length - 1;
  if (last < 0) return null;
  // The points can change under a chosen one, such as when the range changes.
  const i = at === null || at > last ? last : at;
  const chosen = points[i]!;

  const size = (kg: number) => (unit ? fromKg(kg, unit) : kg);
  const values = points.map((p) => size(p.value));
  const marks = ticks(Math.min(...values), Math.max(...values), kind === 'bar', whole);
  const [low, high] = [marks[0]!, marks.at(-1)!];
  const base = HEIGHT - BOTTOM;
  const room = Math.max(1, width - LEFT - 8);
  const [start, end] = [points[0]!.at, points[last]!.at];
  const slot = room / points.length;
  const x = (k: number) => LEFT + (kind === 'bar' ? slot * (k + 0.5) : start === end ? room / 2 : (room * (points[k]!.at - start)) / (end - start));
  const y = (v: number) => 10 + (base - 10) * (1 - (v - low) / (high - low));
  const thick = Math.min(24, Math.max(2, slot - 2));
  const long = end - start > 330 * 864e5;

  const pick = (px: number) => {
    let near = 0;
    for (let k = 1; k <= last; k++) if (Math.abs(x(k) - px) < Math.abs(x(near) - px)) near = k;
    setAt(near);
  };
  const step = (by: number) => setAt(Math.min(last, Math.max(0, i + by)));

  return (
    <View style={{ gap: 10 }}>
      <View aria-hidden>
        <Text kind="title" style={{ fontSize: 28, lineHeight: 33 }}>{show(chosen.value)}</Text>
        <Text kind="small" color="mute">{chosen.title}</Text>
      </View>
      {listed ? (
        <View role="list" aria-label={label}>
          {[...points].reverse().slice(0, rows).map((p, k) => (
            <View key={p.at} role="listitem" style={{ flexDirection: 'row', gap: 12, minHeight: 36, alignItems: 'center', borderTopWidth: k ? 1 : 0, borderColor: c.line }}>
              <Text color="mute" style={{ flex: 1 }}>{p.title}</Text>
              <Text kind="strong" style={{ fontVariant: ['tabular-nums'] }}>{show(p.value)}</Text>
            </View>
          ))}
          {points.length > rows ? <Button title="Show more" onPress={() => setRows(rows + LIST)} /> : null}
        </View>
      ) : (
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={i}
          aria-valuetext={`${chosen.title}, ${show(chosen.value)}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
          onResponderMove={(e) => pick(e.nativeEvent.locationX)}
          {...({
            // Only the web has these: a mouse reads the chart without pressing, and a keyboard with the arrow keys.
            onMouseMove: (e: { nativeEvent: { offsetX: number } }) => pick(e.nativeEvent.offsetX),
            onMouseLeave: () => setAt(null),
            onKeyDown: (e: { key: string; preventDefault(): void }) => {
              const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -last, End: last }[e.key];
              if (!by) return;
              e.preventDefault();
              step(by);
            },
          } as object)}
          // Sideways moves read the chart, and up and down still scrolls the page.
          style={[{ height: HEIGHT, borderRadius: 8 }, { touchAction: 'pan-y', cursor: 'default' } as object]}>
          {width ? (
            <Svg width={width} height={HEIGHT} style={{ pointerEvents: 'none' }} aria-hidden>
              {marks.map((m) => (
                <Line key={m} x1={LEFT} x2={width} y1={y(m)} y2={y(m)} stroke={c.line} strokeWidth={1} />
              ))}
              {marks.map((m) => (
                <SvgText key={m} x={LEFT - 8} y={y(m) + 4} textAnchor="end" fill={c.mute} fontSize={12} fontFamily="ArchivoRegular">{short(m)}</SvgText>
              ))}
              {kind === 'line' ? (
                <>
                  {last ? <Path d={`${points.map((p, k) => `${k ? 'L' : 'M'}${x(k)} ${y(size(p.value))}`).join('')}L${x(last)} ${base}L${x(0)} ${base}Z`} fill={c.accent} opacity={0.12} /> : null}
                  <Line x1={x(i)} x2={x(i)} y1={10} y2={base} stroke={c.mute} strokeWidth={1} />
                  <Path d={points.map((p, k) => `${k ? 'L' : 'M'}${x(k)} ${y(size(p.value))}`).join('')} fill="none" stroke={c.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  <Circle cx={x(i)} cy={y(size(chosen.value))} r={7} fill={c.card} />
                  <Circle cx={x(i)} cy={y(size(chosen.value))} r={5} fill={c.accent} />
                </>
              ) : (
                points.map((p, k) => (p.value > 0 ? <Path key={p.at} d={bar(x(k) - thick / 2, Math.min(y(size(p.value)), base - 1), thick, base)} fill={k === i ? c.accentText : c.accent} /> : null))
              )}
              <SvgText x={LEFT} y={HEIGHT - 5} fill={c.mute} fontSize={12} fontFamily="ArchivoRegular">{day(start, long)}</SvgText>
              {last ? <SvgText x={width} y={HEIGHT - 5} textAnchor="end" fill={c.mute} fontSize={12} fontFamily="ArchivoRegular">{day(end, long)}</SvgText> : null}
            </Svg>
          ) : null}
        </View>
      )}
      {last ? <Button title={listed ? 'Show the chart' : 'Show as a list'} label={`${listed ? 'Show the chart' : 'Show as a list'}: ${label}`} look="quiet" onPress={() => setListed(!listed)} /> : null}
    </View>
  );
};
