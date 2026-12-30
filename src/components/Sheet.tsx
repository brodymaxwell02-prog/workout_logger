import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme/colors';
import { Button } from './Button';
import { Text } from './Text';

export const useReducedMotion = (): boolean => {
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => {});
  }, []);
  return still;
};

/** A panel that comes up from the bottom. Tapping outside it, or Escape, closes it. */
export const Sheet = ({ open, title, onClose, onClosed, children }: { open: boolean; title: string; onClose(): void; onClosed?(): void; children: ReactNode }) => {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const still = useReducedMotion();
  // On the web, a dialog that is open from its very first moment is never treated as one, so it opens just after.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <Modal visible={open && ready} transparent animationType={still ? 'none' : 'fade'} onRequestClose={onClose} onDismiss={onClosed} aria-label={title}>
      <KeyboardAvoidingView enabled={Platform.OS === 'ios'} behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable
          onPress={onClose}
          aria-hidden
          tabIndex={-1}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#000000aa' }}
        />
        <View style={{ width: '100%', maxWidth: 560, maxHeight: '88%', backgroundColor: c.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 20 + bottom, gap: 12 }}>
            <Text kind="heading" heading>{title}</Text>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

type ConfirmProps = { open: boolean; title: string; text: string; yes: string; no: string; onYes(): void; onNo(): void };

/** Asks before anything that cannot be undone. The safe choice is always the bigger button. */
export const Confirm = ({ open, title, text, yes, no, onYes, onNo }: ConfirmProps) => (
  <Sheet open={open} title={title} onClose={onNo}>
    <Text color="mute">{text}</Text>
    <Button title={no} look="main" onPress={onNo} />
    <Button title={yes} onPress={onYes} />
  </Sheet>
);

export type MenuItem = { title: string; onPress(): void; quiet?: boolean; current?: boolean };

/** A list of things to do. Picking one closes it. */
export const Menu = ({ open, title, items, onClose }: { open: boolean; title: string; items: MenuItem[]; onClose(): void }) => {
  const c = useColors();
  const next = useRef<(() => void) | null>(null);
  const pick = (item: MenuItem) => {
    onClose();
    // iPhones do not open a panel, the camera or the photos while another panel is still closing. Browsers only open a
    // file chooser during the tap itself.
    if (Platform.OS === 'ios') next.current = item.onPress;
    else item.onPress();
  };
  const closed = () => {
    const run = next.current;
    next.current = null;
    run?.();
  };
  return (
    <Sheet open={open} title={title} onClose={onClose} onClosed={closed}>
      <View>
        {items.map((item, i) => (
          <Pressable
            key={item.title}
            role="button"
            onPress={() => pick(item)}
            style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderColor: c.line }}>
            <Text color={item.quiet ? 'mute' : 'ink'} style={{ flex: 1 }}>{item.title}</Text>
            {item.current ? <Text kind="small" color="accentText">Current</Text> : null}
          </Pressable>
        ))}
      </View>
      <Button title="Close" onPress={onClose} />
    </Sheet>
  );
};
