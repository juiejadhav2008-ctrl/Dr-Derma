import { useEffect, type ReactNode } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { isConnectionProblem, messageOf } from '@/data/errors';
import { useOnline } from '@/data/queries';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, space } from './tokens';

/** A pulsing block with the size of the content it stands in for. */
export function Skeleton({ height, width = '100%', round = radius.sm }: { height: number; width?: DimensionValue; round?: number }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!still) pulse.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [pulse, still]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return <Animated.View style={[{ height, width, borderRadius: round, backgroundColor: colors.sunken }, style]} />;
}

export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={{ gap: space.lg }}>
      {children}
    </View>
  );
}

interface MessageProps {
  icon: IconName;
  title: string;
  body?: string;
  action?: { title: string; onPress: () => void; icon?: IconName };
  secondary?: { title: string; onPress: () => void; busy?: boolean };
  fill?: boolean;
}

export function Message({ icon, title, body, action, secondary, fill }: MessageProps) {
  const { colors } = useTheme();
  return (
    <View style={[{ alignItems: 'center', gap: space.md, paddingVertical: space.xxxl, paddingHorizontal: space.lg }, fill && { flex: 1, justifyContent: 'center' }]}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs }}>
        <Icon name={icon} size={28} color={colors.textSoft} />
      </View>
      <Text variant="heading" center>
        {title}
      </Text>
      {body ? (
        <Text tone="textSoft" center>
          {body}
        </Text>
      ) : null}
      {action ? <Button title={action.title} icon={action.icon} onPress={action.onPress} style={{ marginTop: space.sm, alignSelf: 'stretch' }} /> : null}
      {secondary ? <Button kind="quiet" title={secondary.title} busy={secondary.busy} onPress={secondary.onPress} /> : null}
    </View>
  );
}

/** With no error, the request is waiting for a connection that is not there. */
export function LoadError({ error, onRetry, fill }: { error: unknown; onRetry: () => void; fill?: boolean }) {
  const offline = !error || isConnectionProblem(error);
  return (
    <Message
      fill={fill}
      icon={offline ? 'offline' : 'alert'}
      title={offline ? 'Could not connect' : 'Could not load this'}
      body={error ? messageOf(error) : 'You are offline. This will load as soon as you are connected.'}
      action={{ title: 'Try again', icon: 'refresh', onPress: onRetry }}
    />
  );
}

export function OfflineNote() {
  const online = useOnline();
  const { colors } = useTheme();
  if (online) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.sunken, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.sm + 2 }}
    >
      <Icon name="offline" size={18} color={colors.textSoft} />
      <Text variant="label" tone="textSoft" style={{ flex: 1 }}>
        You are offline. Showing what was last saved.
      </Text>
    </View>
  );
}

type NoteTone = 'info' | 'good' | 'warn' | 'danger';

/** A short message inside a screen, for things that need to stay visible. */
export function Note({ tone = 'info', icon, children, title }: { tone?: NoteTone; icon?: IconName; title?: string; children: ReactNode }) {
  const { colors } = useTheme();
  const look = {
    info: { fill: colors.sunken, ink: colors.textSoft, icon: 'info' },
    good: { fill: colors.goodTint, ink: colors.good, icon: 'checkCircle' },
    warn: { fill: colors.warnTint, ink: colors.warn, icon: 'alert' },
    danger: { fill: colors.dangerTint, ink: colors.danger, icon: 'alert' },
  } as const satisfies Record<NoteTone, { fill: string; ink: string; icon: IconName }>;
  const { fill, ink, icon: usual } = look[tone];
  return (
    <View
      accessibilityLiveRegion={tone === 'danger' ? 'assertive' : 'none'}
      style={{ flexDirection: 'row', gap: space.md, backgroundColor: fill, borderRadius: radius.md, padding: space.md + 2 }}
    >
      <View style={{ paddingTop: 1 }}>
        <Icon name={icon ?? usual} size={19} color={ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        {title ? <Text variant="label">{title}</Text> : null}
        <Text variant="label" tone="textSoft" style={{ fontWeight: '400' }}>
          {children}
        </Text>
      </View>
    </View>
  );
}
