import { useEffect } from 'react';
import { View } from 'react-native';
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
    const t = setTimeout(clear, 3500);
    return () => clearTimeout(t);
  }, [toast, clear]);
  return (
    <View role="status" aria-live="polite" pointerEvents="none" style={{ position: 'absolute', top: top + 12, left: 16, right: 16 }}>
      {toast ? (
        <View style={{ backgroundColor: c.ink, borderRadius: 16, padding: 14 }}>
          <Text kind="strong" color="bg">{toast.text}</Text>
        </View>
      ) : null}
    </View>
  );
};
