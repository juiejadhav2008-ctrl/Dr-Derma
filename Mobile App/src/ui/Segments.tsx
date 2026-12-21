import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from './Icon';
import { Tap, tick } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { motion, radius } from './tokens';

interface Props<T extends string> {
  options: readonly { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
}

export function Segments<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const position = useSharedValue(index);
  useEffect(() => {
    position.set(withTiming(index, { duration: still ? 0 : motion.base }));
  }, [index, position, still]);

  const slot = (width - 8) / options.length;
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: position.value * slot }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', backgroundColor: colors.sunken, borderRadius: radius.md, padding: 4 }}
    >
      {width > 0 ? (
        <Animated.View
          style={[
            { position: 'absolute', left: 4, top: 4, bottom: 4, width: slot, borderRadius: radius.sm, backgroundColor: colors.dark ? colors.line : colors.surface },
            thumb,
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Tap
            key={option.value}
            ripple={false}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (selected) return;
              tick();
              onChange(option.value);
            }}
            style={{ flex: 1, minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}
          >
            {option.icon ? <Icon name={option.icon} size={17} color={selected ? colors.text : colors.textFaint} /> : null}
            <Text variant="label" tone={selected ? 'text' : 'textFaint'} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {option.label}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}
