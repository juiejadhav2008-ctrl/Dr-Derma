import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from './theme';
import { GUTTER, motion, radius, space } from './tokens';

type Show = (message: string, tone?: 'good' | 'danger') => void;
const ToastContext = createContext<Show>(() => {});
export const useToast = () => use(ToastContext);

/** Short confirmations such as "Copied". Anything that needs a decision stays on the screen instead. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; tone: 'good' | 'danger' } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback<Show>((message, tone = 'good') => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = setTimeout(() => setToast(null), tone === 'danger' ? 5000 : 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const value = useMemo(() => show, [show]);

  return (
    <ToastContext value={value}>
      {children}
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={FadeInDown.duration(motion.base).reduceMotion(ReduceMotion.System)}
          exiting={FadeOutDown.duration(motion.quick).reduceMotion(ReduceMotion.System)}
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={{
            position: 'absolute',
            left: GUTTER,
            right: GUTTER,
            bottom: insets.bottom + 92,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            paddingHorizontal: space.lg,
            paddingVertical: space.md + 2,
            borderRadius: radius.md,
            backgroundColor: colors.dark ? '#e6edf5' : '#17263a',
            elevation: 6,
          }}
        >
          <Icon name={toast.tone === 'good' ? 'checkCircle' : 'alert'} size={20} color={toast.tone === 'good' ? (colors.dark ? '#0f7a4f' : '#62d2a0') : colors.dark ? '#c02a3e' : '#ff8f9c'} />
          <Text variant="label" style={{ flex: 1, color: colors.dark ? '#0f1c2e' : '#ffffff' }}>
            {toast.message}
          </Text>
        </Animated.View>
      ) : null}
    </ToastContext>
  );
}
