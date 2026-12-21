import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Circle, Svg } from 'react-native-svg';
import type { Finding, Level } from '@/data/findings';
import { signed } from '@/data/format';
import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Ring({ size, radius, width, value, color, track, animate }: { size: number; radius: number; width: number; value: number; color: string; track: string; animate: boolean }) {
  const length = 2 * Math.PI * radius;
  const share = Math.min(100, Math.max(0, value)) / 100;
  const progress = useSharedValue(animate ? 0 : share);
  useEffect(() => {
    progress.set(animate ? withTiming(share, { duration: 700, easing: Easing.out(Easing.cubic) }) : share);
  }, [animate, progress, share]);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.value) }));
  const common = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: width, fill: 'none' } as const;
  return (
    <>
      <Circle {...common} stroke={track} />
      {value > 0 ? (
        <AnimatedCircle {...common} stroke={color} strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={animated} />
      ) : null}
    </>
  );
}

/** Skin is always the outer teal ring and hair the inner lavender one, from the home screen to every list row. */
export function ScoreRings({ skin, hair, size = 148, animate = size > 80 }: { skin: number; hair: number; size?: number; animate?: boolean }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const width = size * 0.105;
  const gap = size * 0.035;
  const outer = size / 2 - width / 2 - 1;
  const move = animate && !still;
  return (
    <View accessible focusable={false} accessibilityRole="image" accessibilityLabel={`Skin score ${skin} out of 100, hair score ${hair} out of 100`}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Ring size={size} radius={outer} width={width} value={skin} color={colors.skinMark} track={colors.skinTint} animate={move} />
        <Ring size={size} radius={outer - width - gap} width={width} value={hair} color={colors.hairMark} track={colors.hairTint} animate={move} />
      </Svg>
    </View>
  );
}

export function Key({ kind }: { kind: 'skin' | 'hair' }) {
  const { colors } = useTheme();
  return <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: kind === 'skin' ? colors.skinMark : colors.hairMark }} />;
}

/** A large score with its change since the last scan. */
export function ScoreFigure({ kind, value, change }: { kind: 'skin' | 'hair'; value: number; change?: number }) {
  const { colors } = useTheme();
  const name = kind === 'skin' ? 'Skin' : 'Hair';
  const tone = !change ? 'textFaint' : change > 0 ? 'good' : 'warn';
  return (
    <View
      accessible
      accessibilityLabel={`${name} score ${value} out of 100${change === undefined ? '' : `, ${change === 0 ? 'no change' : `${Math.abs(change)} points ${change > 0 ? 'higher' : 'lower'}`} since the last scan`}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Key kind={kind} />
        <Text variant="label" tone="textSoft">
          {name}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
        <Text variant="display" style={{ fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
        {change === undefined ? (
          <Text variant="label" tone="textFaint">
            of 100
          </Text>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            {change !== 0 ? <Icon name={change > 0 ? 'arrowUp' : 'arrowDown'} size={16} color={colors[tone]} /> : null}
            <Text variant="label" tone={tone}>
              {change === 0 ? 'No change' : signed(change)}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const STEPS: Record<Level, number> = { Clear: 0, Mild: 1, Moderate: 2, Severe: 3 };

/** Three steps plus a word, so the level never depends on colour. */
export function LevelMeter({ level, kind }: { level: Level; kind: 'skin' | 'hair' }) {
  const { colors } = useTheme();
  const fill = kind === 'skin' ? colors.skinMark : colors.hairMark;
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {[1, 2, 3].map((step) => (
        <View key={step} style={{ width: 22, height: 6, borderRadius: 3, backgroundColor: step <= STEPS[level] ? fill : colors.sunken }} />
      ))}
    </View>
  );
}

export function FindingRow({ finding, kind }: { finding: Finding; kind: 'skin' | 'hair' }) {
  const percent = Math.round(finding.confidence * 100);
  return (
    <View
      accessible
      accessibilityLabel={`${finding.name}: ${finding.level}, estimate ${percent} percent. ${finding.note ?? ''}`}
      style={{ paddingHorizontal: space.lg, paddingVertical: space.md + 2, gap: space.xs }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text>{finding.name}</Text>
          <Text variant="caption" tone="textFaint">
            {finding.level} · {percent}%
          </Text>
        </View>
        <LevelMeter level={finding.level} kind={kind} />
      </View>
      {finding.note ? (
        <Text variant="caption" tone="textFaint">
          {finding.note}
        </Text>
      ) : null}
    </View>
  );
}
