import { useEffect, useState } from 'react';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Text } from './Text';
import { motion } from './tokens';

const AFTER = 5000;

/** Explains a long wait while the sleeping server starts. Render it only while something is busy. */
export function SlowNote() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), AFTER);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <Animated.View entering={FadeIn.duration(motion.base).reduceMotion(ReduceMotion.System)} accessibilityLiveRegion="polite">
      <Text variant="label" tone="textSoft" center style={{ fontWeight: '400' }}>
        Waking up the server. This can take up to a minute after a quiet time.
      </Text>
    </Animated.View>
  );
}
