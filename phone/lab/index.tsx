// Not part of the app. Compares ways to make a number box, to see where digits get lost right after opening.
// The iPhone workflow puts this in place of the app when it is asked for "lab" tests.
import '@expo/metro-runtime';
import { registerRootComponent } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { NumberBox } from '@/components/Field';

const CASES = ['raw', 'slowraw', 'box', 'slow', 'app'] as const;
type Case = (typeof CASES)[number];

const style = { width: 120, height: 46, backgroundColor: '#ddd', textAlign: 'center', fontSize: 18 } as const;

const Trial = ({ way, again }: { way: Exclude<Case, 'app'>; again(): void }) => {
  const [value, setValue] = useState<number | null>(null);
  const [log, setLog] = useState('');
  const began = useRef(0);
  const lines = useRef<string[]>([]);
  const note = (what: string) => {
    if (!began.current) began.current = performance.now();
    lines.current.push(`${what}@${Math.round(performance.now() - began.current)}`);
  };
  // Shown only when asked, so that showing it does not get in the way of the typing.
  const spin = (ms: number) => {
    for (const end = performance.now() + ms; performance.now() < end; );
  };
  const all = { 'aria-label': 'lab box', inputMode: 'decimal', style, onFocus: () => note('focus'), onKeyPress: (e: { nativeEvent: { key: string } }) => note(`key ${e.nativeEvent.key}`) } as const;
  return (
    <View style={{ paddingTop: 120, alignItems: 'center', gap: 20 }}>
      {way === 'raw' || way === 'slowraw' ? (
        <TextInput {...all} onChangeText={(t) => { note(`text ${t}`); if (way === 'slowraw') spin(500); }} />
      ) : (
        <View style={{ width: 120 }}>
          <NumberBox label="lab box" value={value} max={9999} decimals={2} onChange={(n) => { note(`text ${n}`); if (way === 'slow') spin(500); setValue(n); }} />
        </View>
      )}
      <Pressable role="button" aria-label="Show log" onPress={() => setLog(`${way}: ${lines.current.join(', ')}`)} style={{ padding: 16 }}><Text>Show log</Text></Pressable>
      <Pressable role="button" aria-label="Again" onPress={again} style={{ padding: 16 }}><Text>Again</Text></Pressable>
      <Text testID="lab-log">{log || 'nothing yet'}</Text>
    </View>
  );
};

const Lab = () => {
  const [way, setWay] = useState<Case | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => void SplashScreen.hideAsync().catch(() => {}), []);
  if (way === 'app') {
    const { App } = require('expo-router/build/qualified-entry') as { App: React.ComponentType };
    return <App />;
  }
  if (way) return <Trial key={round} way={way} again={() => setRound(round + 1)} />;
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: 120, gap: 12, alignItems: 'center' }}>
      {CASES.map((x) => <Pressable key={x} role="button" aria-label={`Lab ${x}`} onPress={() => setWay(x)} style={{ padding: 16 }}><Text>{`Lab ${x}`}</Text></Pressable>)}
    </View>
  );
};

registerRootComponent(Lab);
