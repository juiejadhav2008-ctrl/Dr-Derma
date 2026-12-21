import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { motion } from './tokens';
import { useTheme } from './theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TapProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Shrinks slightly while pressed. Good for buttons and tiles, not for full-width rows. */
  squeeze?: boolean;
  ripple?: boolean;
  haptic?: boolean;
}

/** Every touchable thing in the app, so press feedback is the same everywhere. */
export function Tap({ style, squeeze, ripple = !squeeze, haptic, onPress, onPressIn, onPressOut, ...rest }: TapProps) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const pressed = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.03 }] }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      android_ripple={ripple ? { color: colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,28,46,0.07)' } : undefined}
      {...rest}
      onPressIn={(event) => {
        if (squeeze && !still) pressed.set(withTiming(1, { duration: 80 }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (squeeze) pressed.set(withTiming(0, { duration: motion.quick }));
        onPressOut?.(event);
      }}
      onPress={(event) => {
        if (haptic) tick();
        onPress?.(event);
      }}
      style={[style, squeeze && animated]}
    />
  );
}

// Android's own touch effects feel right on every phone, unlike a raw vibration
export const tick = () => void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click).catch(() => {});
export const celebrate = () => void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
export const warnBuzz = () => void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject).catch(() => {});
