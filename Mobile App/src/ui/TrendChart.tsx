import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { Circle, Line, Path, Svg } from 'react-native-svg';
import { friendlyDate, shortDate } from '@/data/format';
import type { ScanSummary } from '@/data/types';
import { Key } from './Scores';
import { tick } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

const HEIGHT = 168;
const PAD = { top: 12, bottom: 12, left: 10, right: 34 };

/** Skin and hair on one fixed 0 to 100 scale. Touch or drag to read any scan. `scans` runs from oldest to newest. */
export function TrendChart({ scans }: { scans: ScanSummary[] }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const last = scans.length - 1;
  const index = Math.min(picked ?? last, last);
  const selected = scans[index]!;

  const plotWidth = Math.max(1, width - PAD.left - PAD.right);
  const x = (i: number) => PAD.left + (last === 0 ? plotWidth / 2 : (i / last) * plotWidth);
  const y = (score: number) => PAD.top + (1 - score / 100) * (HEIGHT - PAD.top - PAD.bottom);
  const path = (score: (s: ScanSummary) => number) =>
    scans.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(score(s)).toFixed(1)}`).join('');

  const pickAt = (position: number) => {
    const next = Math.min(last, Math.max(0, Math.round(((position - PAD.left) / plotWidth) * last)));
    if (next !== index) {
      setPicked(next);
      tick();
    }
  };
  // Sideways drags read the chart, up and down still scrolls the page
  const drag = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onUpdate((event) => runOnJS(pickAt)(event.x));
  const tap = Gesture.Tap().onEnd((event) => runOnJS(pickAt)(event.x));

  const series = [
    { kind: 'skin', label: 'Skin', color: colors.skinMark, score: (s: ScanSummary) => s.skin_health_score },
    { kind: 'hair', label: 'Hair', color: colors.hairMark, score: (s: ScanSummary) => s.hair_health_score },
  ] as const;

  return (
    <View style={{ gap: space.md }}>
      <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space.lg, rowGap: 4 }}>
        <Text variant="label" tone="textSoft" style={{ flexGrow: 1 }}>
          {friendlyDate(selected.created_at)}
        </Text>
        {series.map((s) => (
          <View key={s.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Key kind={s.kind} />
            <Text variant="label" tone="textSoft">
              {s.label}
            </Text>
            <Text variant="subheading" style={{ fontVariant: ['tabular-nums'] }}>
              {s.score(selected)}
            </Text>
          </View>
        ))}
      </View>

      <GestureDetector gesture={Gesture.Race(drag, tap)}>
        <View
          collapsable={false}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Scores over ${scans.length} scans. Skin went from ${scans[0]!.skin_health_score} to ${scans[last]!.skin_health_score}. Hair went from ${scans[0]!.hair_health_score} to ${scans[last]!.hair_health_score}. Every scan is listed below.`}
          style={{ height: HEIGHT }}
        >
          {width > 0 ? (
            <Svg width={width} height={HEIGHT}>
              {[0, 50, 100].map((score) => (
                <Line key={score} x1={PAD.left} x2={width - PAD.right + 6} y1={y(score)} y2={y(score)} stroke={colors.line} strokeWidth={1} />
              ))}
              <Line x1={x(index)} x2={x(index)} y1={y(100)} y2={y(0)} stroke={colors.textFaint} strokeWidth={1} />
              {series.map((s) => (
                <Path key={s.kind} d={path(s.score)} stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              ))}
              {series.map((s) => (
                <Circle key={s.kind} cx={x(index)} cy={y(s.score(selected))} r={6} fill={s.color} stroke={colors.surface} strokeWidth={2.5} />
              ))}
            </Svg>
          ) : null}
          {[0, 50, 100].map((score) => (
            <Text key={score} variant="caption" tone="textFaint" maxFontSizeMultiplier={1} style={{ position: 'absolute', right: 0, top: y(score) - 9, fontSize: 12 }}>
              {score}
            </Text>
          ))}
        </View>
      </GestureDetector>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingRight: PAD.right - 8 }}>
        <Text variant="caption" tone="textFaint">
          {shortDate(scans[0]!.created_at)}
        </Text>
        <Text variant="caption" tone="textFaint">
          {shortDate(scans[last]!.created_at)}
        </Text>
      </View>
    </View>
  );
}
