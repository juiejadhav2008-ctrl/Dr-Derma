import { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Circle, Svg } from 'react-native-svg';
import { useTheme } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The app's teal and lavender rings, drawn once. They stand for skin and hair, without any score. */
export function BrandRings({ size, delay = 150, duration = 900, thickness = 0.06 }: { size: number; delay?: number; duration?: number; thickness?: number }) {
  const { colors } = useTheme();
  const stroke = size * thickness;
  const outer = size / 2 - stroke / 2 - 1;
  const inner = outer - stroke * 1.5;
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }} accessible={false}>
      <Arc size={size} radius={outer} stroke={stroke} color={colors.skinMark} track={colors.skinTint} share={0.78} delay={delay} duration={duration} />
      <Arc size={size} radius={inner} stroke={stroke} color={colors.hairMark} track={colors.hairTint} share={0.62} delay={delay + 150} duration={duration} />
    </Svg>
  );
}

function Arc({ size, radius, stroke, color, track, share, delay, duration }: { size: number; radius: number; stroke: number; color: string; track: string; share: number; delay: number; duration: number }) {
  const still = useReducedMotion();
  const length = 2 * Math.PI * radius;
  const drawn = useSharedValue(still ? share : 0);
  useEffect(() => {
    if (!still) drawn.set(withDelay(delay, withTiming(share, { duration, easing: Easing.out(Easing.cubic) })));
  }, [delay, drawn, duration, share, still]);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));
  const common = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: stroke, fill: 'none' } as const;
  return (
    <>
      <Circle {...common} stroke={track} />
      <AnimatedCircle {...common} stroke={color} strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={animated} />
    </>
  );
}
