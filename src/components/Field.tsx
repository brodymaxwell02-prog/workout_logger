import { useState } from 'react';
import { Platform, Pressable, ScrollView, View, type TextInputProps } from 'react-native';
import { parseNumber } from '@/domain/units';
import { useColors } from '@/theme/colors';
import { Input } from './Input';
import { Text } from './Text';

type FieldProps = Omit<TextInputProps, 'style'> & { label: string; hideLabel?: boolean };

export const Field = ({ label, hideLabel, multiline, ...rest }: FieldProps) => {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {hideLabel ? null : <Text kind="small" color="mute">{label}</Text>}
      <Input
        aria-label={label}
        multiline={multiline}
        placeholderTextColor={c.mute}
        // On one line, this key puts the keyboard away.
        returnKeyType={multiline ? undefined : rest.inputMode === 'search' ? 'search' : 'done'}
        {...rest}
        style={{
          minHeight: multiline ? 92 : 48, borderRadius: 12, backgroundColor: c.raised, color: c.ink, fontFamily: 'ArchivoRegular', fontSize: 16,
          paddingHorizontal: 14, paddingVertical: 11, textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
};

type NumberProps = {
  label: string;
  value: number | null;
  onChange(value: number | null): void;
  max: number;
  decimals?: number;
  /** Shows the number paler, because it is only a suggestion. */
  faint?: boolean;
  plain?: boolean;
  /** Shows at least this many digits when not typing, such as 05 for minutes. */
  digits?: number;
};

/** A box for one number. Anything that is not a sensible number is not accepted. */
export const NumberBox = ({ label, value, onChange, max, decimals = 0, faint, plain, digits = 1 }: NumberProps) => {
  const c = useColors();
  // While typing, the text is kept as typed, so "62." can become "62.5".
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <View style={{ width: '100%', borderRadius: 10, backgroundColor: plain ? 'transparent' : c.raised }}>
      <Input
        aria-label={label}
        inputMode={decimals ? 'decimal' : 'numeric'}
        // Number keys have no way to close themselves. This puts a Done button above them on iPhones.
        returnKeyType="done"
        // On iPhones, this happens so late that it can select a digit that was just typed, and the next one then replaces it.
        // There, modules/camera-check does it instead, before any key can be tapped.
        selectTextOnFocus={Platform.OS !== 'ios'}
        // On iPhones, a box otherwise keeps a sideways swipe that starts on it, and the row it is in cannot be swiped away.
        rejectResponderTermination={false}
        autoComplete="off"
        value={typing ?? (value === null ? '' : String(value).padStart(digits, '0'))}
        onFocus={() => setTyping(value === null ? '' : String(value))}
        onBlur={() => setTyping(null)}
        onChangeText={(text) => {
          const n = parseNumber(text, max, decimals);
          if (n === undefined) return;
          setTyping(text);
          onChange(n);
        }}
        style={{
          width: '100%', height: 46, borderRadius: 10, padding: 0, textAlign: 'center', fontSize: 18, color: c.ink, fontFamily: 'ArchivoBold',
          // Not with a color or a font. On iPhones, changing those during typing writes the text again, which can swallow the next digit.
          opacity: faint && typing === null ? 0.65 : 1,
        }}
      />
    </View>
  );
};

type StepperProps = { label: string; value: number; shown?: string; step?: number; min: number; max: number; onChange(value: number): void };

export const Stepper = ({ label, value, shown, step = 1, min, max, onChange }: StepperProps) => {
  const c = useColors();
  const button = (sign: 1 | -1) => {
    const next = Math.min(max, Math.max(min, value + sign * step));
    return (
      <Pressable
        role="button"
        aria-label={`${label}, ${sign > 0 ? 'more' : 'less'}`}
        disabled={next === value}
        onPress={() => onChange(next)}
        style={{ width: 44, height: 46, alignItems: 'center', justifyContent: 'center', opacity: next === value ? 0.4 : 1 }}>
        <Text kind="strong" style={{ fontSize: 22, lineHeight: 26 }}>{sign > 0 ? '+' : '\u2212'}</Text>
      </Pressable>
    );
  };
  return (
    <View role="group" aria-label={label} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.raised, borderRadius: 12 }}>
      {button(-1)}
      <Text kind="strong" aria-live="polite" style={{ flexGrow: 1, minWidth: 40, textAlign: 'center', fontSize: 17 }}>{shown ?? value}</Text>
      {button(1)}
    </View>
  );
};

type ChipsProps = { label: string; options: readonly (readonly [value: string, title: string])[]; value: string; onChange(value: string): void; wrap?: boolean };

/** One choice out of many, in a row that scrolls sideways or wraps. */
export const Chips = ({ label, options, value, onChange, wrap }: ChipsProps) => {
  const c = useColors();
  const chips = options.map(([v, title]) => {
    const on = v === value;
    return (
      <Pressable
        key={v}
        role="button"
        {...{ 'aria-pressed': on }}
        accessibilityState={{ selected: on }}
        onPress={() => onChange(v)}
        style={{ minHeight: 44, minWidth: 44, borderRadius: 12, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : c.raised }}>
        <Text kind="strong" color={on ? 'bg' : 'ink'} style={{ fontSize: 15 }}>{title}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View role="group" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{chips}</View>;
  return (
    <View role="group" aria-label={label} style={{ marginHorizontal: -16 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 3 }}>
        {chips}
      </ScrollView>
    </View>
  );
};
