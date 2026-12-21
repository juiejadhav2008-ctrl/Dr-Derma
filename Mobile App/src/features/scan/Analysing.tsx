import { Image } from 'expo-image';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { GUTTER, radius, space } from '@/ui/tokens';

/** The server reports no progress, so this shows activity and time-based reassurance, never a percentage. */
export function Analysing({ photo, demo }: { photo: string | undefined; demo?: boolean }) {
  useKeepAwake();
  const { colors } = useTheme();
  const still = useReducedMotion();
  const window = useWindowDimensions();
  const width = Math.min(window.width * 0.62, window.height * 0.34);
  const height = width / 0.75;
  const [slow, setSlow] = useState(false);
  const sweep = useSharedValue(0);

  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    sweep.set(withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [sweep]);

  const bar = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.value * (height - 3) }] }));
  const glow = useAnimatedStyle(() => ({ opacity: 0.35 + sweep.value * 0.5 }));

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxl, paddingHorizontal: GUTTER + space.md }}>
      <View style={{ width, height, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        {photo ? <Image source={{ uri: photo }} contentFit="cover" cachePolicy="none" style={{ width, height, opacity: 0.85 }} /> : <Icon name="scan" size={width * 0.4} weight={1} color={colors.textFaint} />}
        {still ? (
          <Animated.View style={[{ position: 'absolute', inset: 0, borderWidth: 3, borderColor: colors.action, borderRadius: radius.lg }, glow]} />
        ) : (
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 3, backgroundColor: colors.action }, bar]} />
        )}
      </View>
      <View style={{ gap: space.sm }} accessible accessibilityLiveRegion="polite" accessibilityState={{ busy: true }}>
        <Text variant="heading" center>
          {slow ? 'Still working' : demo ? 'Making a demo result' : 'Analysing your photos'}
        </Text>
        <Text tone="textSoft" center>
          {slow
            ? 'The first scan after a quiet time takes longer. If you leave, the result will be waiting on your home screen.'
            : demo
              ? 'This example uses a drawing, so no camera is needed.'
              : 'Checking your skin, hair and lighting. Please stay connected.'}
        </Text>
      </View>
    </View>
  );
}
