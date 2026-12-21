import { useRef } from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, space, TOUCH } from './tokens';

type Kind = 'primary' | 'secondary' | 'quiet' | 'danger' | 'danger-quiet';

interface Props {
  title: string;
  onPress: () => void;
  kind?: Kind;
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  hint?: string;
}

/** A second tap this soon after the first is a double tap, not a new request. */
const REPEAT_GAP = 700;

function useOncePress(onPress: () => void) {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    if (now - last.current < REPEAT_GAP) return;
    last.current = now;
    onPress();
  };
}

export function Button({ title, onPress, kind = 'primary', icon, busy, disabled, compact, style, hint }: Props) {
  const { colors } = useTheme();
  const press = useOncePress(onPress);
  const look: Record<Kind, { fill: string; ink: string }> = {
    primary: { fill: colors.action, ink: colors.onAction },
    secondary: { fill: colors.sunken, ink: colors.text },
    quiet: { fill: 'transparent', ink: colors.action },
    danger: { fill: colors.dangerFill, ink: '#ffffff' },
    'danger-quiet': { fill: 'transparent', ink: colors.danger },
  };
  const { fill, ink } = look[kind];
  const off = disabled || busy;

  return (
    <Tap
      squeeze
      haptic={kind === 'primary'}
      disabled={off}
      onPress={press}
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(busy) }}
      style={[
        {
          minHeight: compact ? TOUCH : 54,
          paddingHorizontal: compact ? space.lg : space.xl,
          paddingVertical: space.sm,
          borderRadius: radius.md,
          backgroundColor: fill,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled && !busy ? 0.45 : 1,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, opacity: busy ? 0 : 1 }}>
        {icon ? <Icon name={icon} size={20} color={ink} /> : null}
        <Text variant={compact ? 'label' : 'subheading'} center style={{ color: ink, flexShrink: 1 }}>
          {title}
        </Text>
      </View>
      {busy ? <ActivityIndicator color={ink} style={{ position: 'absolute' }} /> : null}
    </Tap>
  );
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
  size?: number;
  disabled?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({ icon, label, onPress, color, background, size = 22, disabled, selected, style }: IconButtonProps) {
  const press = useOncePress(onPress);
  return (
    <Tap
      squeeze
      onPress={press}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled), selected }}
      style={[
        {
          width: TOUCH,
          height: TOUCH,
          borderRadius: TOUCH / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: background,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={size} color={color} />
    </Tap>
  );
}
