import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, Switch, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, space } from './tokens';

/** One flat surface with hairlines between its rows, instead of a separate card for each item. */
export function Group({ children, inset = space.lg, style }: { children: ReactNode; inset?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.line,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {rows.map((row, index) => (
        <Fragment key={row.key ?? index}>
          {index > 0 ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: inset }} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

interface RowProps {
  title: string;
  note?: string;
  icon?: IconName;
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  label?: string;
}

export function Row({ title, note, icon, value, onPress, right, danger, disabled, label }: RowProps) {
  const { colors } = useTheme();
  const body = (
    <>
      {icon ? <Icon name={icon} size={21} color={danger ? colors.danger : colors.textSoft} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" tone={danger ? 'danger' : 'text'}>
          {title}
        </Text>
        {note ? (
          <Text variant="caption" tone="textFaint">
            {note}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="label" tone="textSoft" style={{ maxWidth: '45%', textAlign: 'right' }}>
          {value}
        </Text>
      ) : null}
      {right ?? (onPress && !danger ? <Icon name="next" size={18} color={colors.textFaint} /> : null)}
    </>
  );
  const style: ViewStyle = {
    minHeight: 58,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    opacity: disabled ? 0.5 : 1,
  };
  return onPress ? (
    <Tap onPress={onPress} disabled={disabled} style={style} accessibilityLabel={label ?? [title, value, note].filter(Boolean).join(', ')}>
      {body}
    </Tap>
  ) : (
    <View style={style} accessible={!right} accessibilityLabel={right ? undefined : (label ?? [title, value, note].filter(Boolean).join(', '))}>
      {body}
    </View>
  );
}

export function SwitchRow({ title, note, icon, value, onChange, disabled }: { title: string; note?: string; icon?: IconName; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Tap
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={[title, note].filter(Boolean).join(', ')}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{ minHeight: 58, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}
    >
      {icon ? <Icon name={icon} size={21} color={colors.textSoft} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body">{title}</Text>
        {note ? (
          <Text variant="caption" tone="textFaint">
            {note}
          </Text>
        ) : null}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch
          value={value}
          disabled={disabled}
          trackColor={{ true: colors.skinMark, false: colors.line }}
          thumbColor={value ? '#ffffff' : colors.textFaint}
        />
      </View>
    </Tap>
  );
}
