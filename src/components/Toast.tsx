import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/state/app';
import { useColors } from '@/theme/colors';
import { Text } from './Text';

export const Toast = () => {
  const c = useColors();
  const { top } = useSafeAreaInsets();
  const toast = useApp((s) => s.toast);
  const clear = useApp((s) => s.clearToast);
  useEffect(() => {
    if (!toast) return;
    // Longer sentences stay longer.
    const t = setTimeout(clear, toast.action ? 6000 : Math.max(3500, toast.text.length * 75));
    return () => clearTimeout(t);
  }, [toast, clear]);
  const action = toast?.action;
  // Under the top row when it has a button, so it never sits on Back or Finish. Without one, taps go through it.
  const from = top + (action ? 60 : 8);
  return (
    <View role="status" aria-live="polite" pointerEvents="box-none" style={{ position: 'absolute', top: from, left: 16, right: 16 }}>
      {toast ? (
        <View pointerEvents={action ? 'auto' : 'none'} style={{ backgroundColor: c.ink, borderRadius: 16, paddingLeft: 14, paddingRight: action ? 4 : 14, flexDirection: 'row', alignItems: 'center' }}>
          <Text kind="strong" color="bg" style={{ flex: 1, paddingVertical: 14 }}>{toast.text}</Text>
          {action ? (
            <Pressable
              role="button"
              onPress={() => {
                clear();
                action.run();
              }}
              style={{ minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
              <Text kind="strong" color="bg" style={{ textDecorationLine: 'underline' }}>{action.title}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};
