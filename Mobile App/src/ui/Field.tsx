import { useRef, useState, type Ref } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { IconButton } from './Button';
import { Tap, tick } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, space, TOUCH } from './tokens';

interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  help?: string;
  secret?: boolean;
  ref?: Ref<TextInputInstance>;
}

export function Field({ label, error, help, secret, multiline, onFocus, onBlur, ref, ...rest }: FieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const own = useRef<TextInputInstance>(null);
  const note = error || help;

  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" tone="textSoft">
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.surface,
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: error ? colors.danger : focused ? colors.action : colors.line,
        }}
      >
        <TextInput
          ref={ref ?? own}
          accessibilityLabel={label}
          accessibilityHint={note}
          placeholderTextColor={colors.textFaint}
          cursorColor={colors.action}
          selectionColor={colors.dark ? '#2c6d77' : '#b5e7ed'}
          secureTextEntry={secret && hidden}
          multiline={multiline}
          maxFontSizeMultiplier={1.6}
          {...rest}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={{
            flex: 1,
            minHeight: multiline ? 112 : 54,
            paddingHorizontal: space.lg,
            paddingVertical: space.md,
            fontFamily: 'Outfit',
            fontSize: 16,
            color: colors.text,
            textAlignVertical: multiline ? 'top' : 'center',
          }}
        />
        {secret ? (
          <IconButton
            icon={hidden ? 'eye' : 'eyeOff'}
            label={hidden ? 'Show password' : 'Hide password'}
            color={colors.textFaint}
            size={20}
            onPress={() => setHidden((h) => !h)}
          />
        ) : null}
      </View>
      {note ? (
        <Text variant="caption" tone={error ? 'danger' : 'textFaint'} accessibilityLiveRegion={error ? 'polite' : 'none'}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
}

/** All options visible at once, so picking one takes a single tap. */
export function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text variant="label" tone="textSoft">
        {label}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {options.map((option) => {
          const selected = option === value;
          return (
            <Tap
              key={option}
              squeeze
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={option}
              onPress={() => {
                tick();
                onChange(option);
              }}
              style={{
                minHeight: TOUCH,
                justifyContent: 'center',
                paddingHorizontal: space.lg,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: selected ? colors.action : colors.line,
                backgroundColor: selected ? colors.skinTint : colors.surface,
              }}
            >
              <Text variant="label" tone={selected ? 'action' : 'text'}>
                {option}
              </Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

/** Age is quicker to adjust than to type, and it can never be invalid. */
export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  const { colors } = useTheme();
  const [text, setText] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const step = (by: number) => {
    tick();
    setText(null);
    onChange(clamp(value + by));
  };
  const button = (by: -1 | 1) => (
    <Tap
      squeeze
      onPress={() => step(by)}
      accessibilityLabel={by > 0 ? `Increase ${label.toLowerCase()}` : `Decrease ${label.toLowerCase()}`}
      disabled={clamp(value + by) === value}
      style={{ width: 56, height: 54, alignItems: 'center', justifyContent: 'center', opacity: clamp(value + by) === value ? 0.35 : 1 }}
    >
      <Text variant="title" tone="action" style={{ fontWeight: '400' }}>
        {by > 0 ? '+' : '−'}
      </Text>
    </Tap>
  );
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="textSoft">
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line }}>
        {button(-1)}
        <TextInput
          accessibilityLabel={label}
          keyboardType="number-pad"
          maxLength={3}
          selectTextOnFocus
          value={text ?? String(value)}
          cursorColor={colors.action}
          maxFontSizeMultiplier={1.4}
          onChangeText={(next) => {
            const digits = next.replace(/\D/g, '');
            setText(digits);
            if (digits && Number(digits) >= min && Number(digits) <= max) onChange(Number(digits));
          }}
          onBlur={() => setText(null)}
          style={{ width: 64, textAlign: 'center', fontFamily: 'Outfit', fontWeight: '600', fontSize: 20, color: colors.text, paddingVertical: space.md }}
        />
        {button(1)}
      </View>
    </View>
  );
}
