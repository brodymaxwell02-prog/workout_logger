import { useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme/colors';
import { Button } from './Button';
import { Text } from './Text';

type Props = { open: boolean; title: string; text: string; yes: string; no: string; onYes(): void; onNo(): void };

/** Asks before anything that cannot be undone. The safe choice is always the bigger button. */
export const Confirm = ({ open, title, text, yes, no, onYes, onNo }: Props) => {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => {});
  }, []);
  return (
    <Modal visible={open} transparent animationType={still ? 'none' : 'fade'} onRequestClose={onNo} aria-label={title}>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable
          onPress={onNo}
          aria-hidden
          tabIndex={-1}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#000000aa' }}
        />
        <View
          style={{ width: '100%', maxWidth: 560, backgroundColor: c.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 20 + bottom, gap: 12 }}>
          <Text kind="heading" heading>{title}</Text>
          <Text color="mute">{text}</Text>
          <Button title={no} look="main" onPress={onNo} />
          <Button title={yes} onPress={onYes} />
        </View>
      </View>
    </Modal>
  );
};
