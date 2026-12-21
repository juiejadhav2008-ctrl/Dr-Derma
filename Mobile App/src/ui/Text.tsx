import { Text as NativeText, type TextProps as NativeTextProps, type TextStyle } from 'react-native';
import type { Palette } from './palette';
import { useTheme } from './theme';

export type TextVariant = 'display' | 'title' | 'heading' | 'subheading' | 'body' | 'label' | 'caption';
type Tone = { [K in keyof Palette]: Palette[K] extends string ? K : never }[keyof Palette];

const VARIANTS: Record<TextVariant, TextStyle> = {
  display: { fontSize: 44, lineHeight: 48, fontWeight: '600', letterSpacing: -1 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '600', letterSpacing: -0.5 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.2 },
  subheading: { fontSize: 17, lineHeight: 23, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
};

// Big text grows less, so large accessibility sizes stay readable without breaking the layout
const MAX_SCALE: Partial<Record<TextVariant, number>> = { display: 1.3, title: 1.4, heading: 1.6 };

export interface TextProps extends NativeTextProps {
  variant?: TextVariant;
  tone?: Tone;
  center?: boolean;
  strong?: boolean;
}

export function Text({ variant = 'body', tone = 'text', center, strong, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <NativeText
      maxFontSizeMultiplier={MAX_SCALE[variant] ?? 2}
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...rest}
      style={[
        { fontFamily: 'Outfit', color: colors[tone] },
        VARIANTS[variant],
        strong && { fontWeight: '600' },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}
