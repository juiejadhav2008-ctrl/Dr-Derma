import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { BrandMark } from '@/ui/Brand';
import { BrandRings } from '@/ui/BrandRings';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

// Android draws the still logo 132 dp wide, and the shape fills 94 % of it (tools/make-brand-art.mjs).
// Starting from exactly that size and place makes the hand-over invisible.
const LOGO = 124;
const RINGS = 236;

/**
 * Plays once when the app starts: the sparkles pulse, the skin and hair rings draw around them,
 * the name appears, and everything fades to reveal the app, which is already loaded underneath.
 */
export function AnimatedSplash() {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const [done, setDone] = useState(false);
  const pulse = useSharedValue(1);
  const name = useSharedValue(0);
  const cover = useSharedValue(1);

  useEffect(() => {
    const finish = () => setDone(true);
    if (still) {
      cover.set(withDelay(250, withTiming(0, { duration: 250 }, (end) => end && runOnJS(finish)())));
      return;
    }
    pulse.set(withSequence(withTiming(0.88, { duration: 160, easing: Easing.out(Easing.quad) }), withSpring(1, { damping: 7, stiffness: 180 })));
    name.set(withDelay(450, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) })));
    cover.set(withDelay(1250, withTiming(0, { duration: 320, easing: Easing.in(Easing.quad) }, (end) => end && runOnJS(finish)())));
  }, [cover, name, pulse, still]);

  const logo = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const title = useAnimatedStyle(() => ({ opacity: name.value, transform: [{ translateY: (1 - name.value) * 12 }] }));
  const whole = useAnimatedStyle(() => ({ opacity: cover.value, transform: [{ scale: 1 + (1 - cover.value) * 0.06 }] }));

  if (done) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', zIndex: 100 }, whole]}
    >
      {still ? null : (
        <View style={{ position: 'absolute' }}>
          <BrandRings size={RINGS} delay={120} duration={850} thickness={0.045} />
        </View>
      )}
      <Animated.View style={logo}>
        <BrandMark size={LOGO} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: '50%', marginTop: RINGS / 2 + 28 }, title]}>
        <Text variant="title" center>
          Dr.Derma
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

