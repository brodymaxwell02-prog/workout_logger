import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Pressable, Vibration, View } from 'react-native';
import { clearRestAlert, setRestAlert } from '@/data/alerts';
import { addRest } from '@/domain/active';
import { clock } from '@/domain/units';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import { useNow } from './hooks';
import { Icon } from './Icon';
import { Text } from './Text';

/** Says when the rest is over, on whatever screen is open. */
export const RestWatch = () => {
  const end = useApp((s) => s.active?.rest?.end);
  const ready = useApp((s) => s.status === 'ready');
  useEffect(() => {
    // Until everything is read, it is not known whether a rest is going.
    if (ready) void setRestAlert(end ?? null);
  }, [end, ready]);
  useEffect(() => {
    clearRestAlert();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && clearRestAlert());
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!end) return;
    const timer = setTimeout(() => {
      const { change, say } = useApp.getState();
      void change((w) => (w.rest?.end === end ? { ...w, rest: null } : w));
      // Coming back much later, there is nothing to announce.
      const late = Date.now() - end;
      if (late > 60_000) return;
      say('Rest is over. Next set.');
      // The alert already did, when the app was closed at the time.
      if (late < 1500) Vibration.vibrate(400);
    }, Math.max(0, end - Date.now()));
    return () => clearTimeout(timer);
  }, [end]);
  return null;
};

export const Elapsed = ({ start }: { start: number }) => <>{clock((useNow(1000) - start) / 1000)}</>;

export const RestBar = () => {
  const c = useColors();
  const rest = useApp((s) => s.active?.rest);
  const now = useNow(250, !!rest);
  if (!rest) return null;
  const left = Math.max(0, (rest.end - now) / 1000);
  const step = (seconds: number) => void useApp.getState().change((w) => addRest(w, seconds, Date.now()));
  const button = (title: string, label: string, onPress: () => void) => (
    <Pressable role="button" aria-label={label} onPress={onPress} style={{ minWidth: 52, height: 44, borderRadius: 12, backgroundColor: c.raised, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }}>
      <Text kind="strong">{title}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 10 }}>
      <View aria-hidden style={{ height: 5, borderRadius: 3, backgroundColor: c.raised, overflow: 'hidden' }}>
        <View style={{ height: 5, width: `${Math.min(100, (left / rest.length) * 100)}%`, backgroundColor: c.accent }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View role="timer" style={{ flex: 1 }}>
          <Text kind="small" color="mute">Rest</Text>
          <Text kind="heading" style={{ fontVariant: ['tabular-nums'] }}>{clock(Math.ceil(left))}</Text>
        </View>
        {button('-15', '-15 seconds of rest', () => step(-15))}
        {button('+15', '+15 seconds of rest', () => step(15))}
        {button('Skip', 'Skip rest', () => void useApp.getState().change((w) => ({ ...w, rest: null })))}
      </View>
    </View>
  );
};

/** Above the tabs while a workout is going, to get back to it. */
export const MiniBar = () => {
  const c = useColors();
  const router = useRouter();
  const name = useApp((s) => s.active?.name);
  const start = useApp((s) => s.active?.start);
  const rest = useApp((s) => s.active?.rest);
  const now = useNow(1000, start !== undefined);
  if (start === undefined) return null;
  return (
    <Pressable
      role="button"
      onPress={() => router.push('/workout')}
      style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, backgroundColor: c.raised, borderTopWidth: 1, borderColor: c.line }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.accent }} />
      <View style={{ flex: 1 }}>
        <Text kind="strong" numberOfLines={1}>{name}</Text>
        <Text kind="small" color="mute" style={{ fontVariant: ['tabular-nums'] }}>
          {rest && rest.end > now ? `Rest ${clock(Math.ceil((rest.end - now) / 1000))}` : clock((now - start) / 1000)}
        </Text>
      </View>
      <Text kind="strong" color="accentText">Resume</Text>
      <Icon name="right" color={c.accentText} />
    </Pressable>
  );
};
