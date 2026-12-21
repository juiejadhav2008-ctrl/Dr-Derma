import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Modal, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './Button';
import { Tap, warnBuzz } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { GUTTER, motion, radius, space } from './tokens';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

/** Bottom sheet for short choices and confirmations. Drag it down, tap outside or go back to close it. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const still = useReducedMotion();
  const [mounted, setMounted] = useState(open);
  const offset = useSharedValue(height);
  if (open && !mounted) setMounted(true);

  const unmount = useCallback(() => setMounted(false), []);

  useEffect(() => {
    if (!mounted) return;
    const duration = still ? 0 : open ? motion.slow : motion.base;
    offset.set(
      withTiming(open ? 0 : height, { duration, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished && !open) runOnJS(unmount)();
      })
    );
  }, [open, mounted, height, offset, still, unmount]);

  const drag = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((event) => {
      offset.set(Math.max(0, event.translationY));
    })
    .onEnd((event) => {
      if (event.translationY > 90 || event.velocityY > 700) runOnJS(onClose)();
      else offset.set(withTiming(0, { duration: motion.quick }));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, offset.value / (height * 0.5)) }));

  if (!mounted) return null;
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: colors.scrim }, scrimStyle]}>
          <Tap ripple={false} accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              maxHeight: height * 0.86,
              backgroundColor: colors.surface,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingBottom: insets.bottom + space.lg,
            },
            sheetStyle,
          ]}
        >
          <GestureDetector gesture={drag}>
            <View style={{ paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.md, gap: space.lg }}>
              <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: radius.full, backgroundColor: colors.line }} />
              {title ? <Text variant="heading">{title}</Text> : null}
            </View>
          </GestureDetector>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: GUTTER, gap: space.lg }} style={{ flexGrow: 0 }}>
            {children}
          </ScrollView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => void;
  busy?: boolean;
  error?: string | null;
  cancel?: string;
}

/** Names exactly what will be deleted, with the safe choice always available. */
export function ConfirmSheet({ open, onClose, title, body, confirm, onConfirm, busy, error, cancel = 'Cancel' }: ConfirmProps) {
  return (
    <Sheet open={open} onClose={busy ? () => {} : onClose} title={title}>
      <Text tone="textSoft">{body}</Text>
      {error ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}
      <View style={{ gap: space.sm }}>
        <Button
          kind="danger"
          title={confirm}
          busy={busy}
          onPress={() => {
            warnBuzz();
            onConfirm();
          }}
        />
        <Button kind="secondary" title={cancel} disabled={busy} onPress={onClose} />
      </View>
    </Sheet>
  );
}
