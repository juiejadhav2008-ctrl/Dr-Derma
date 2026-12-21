import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { dark, light, type Palette } from './palette';

export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_KEY = 'theme';

interface ThemeValue {
  colors: Palette;
  choice: ThemeChoice;
  setChoice: (choice: ThemeChoice) => void;
  ready: boolean;
}

const ThemeContext = createContext<ThemeValue>({ colors: light, choice: 'system', setChoice: () => {}, ready: true });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoiceState] = useState<ThemeChoice>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') setChoiceState(saved);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const colors = (choice === 'system' ? system : choice) === 'dark' ? dark : light;

  // The window behind the app shows during transitions and when the keyboard opens
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors]);

  const setChoice = useCallback((next: ThemeChoice) => {
    setChoiceState(next);
    void AsyncStorage.setItem(THEME_KEY, next);
  }, []);

  const value = useMemo(() => ({ colors, choice, setChoice, ready }), [colors, choice, setChoice, ready]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export const useTheme = () => use(ThemeContext);

/** Gives part of the screen a fixed theme, whatever the app is set to. */
function ThemeZone({ colors, children }: { colors: Palette; children: ReactNode }) {
  const outer = use(ThemeContext);
  const value = useMemo(() => ({ ...outer, colors }), [outer, colors]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

/** The camera screens are dark in both themes, so the photo stands out. */
export function DarkZone({ children }: { children: ReactNode }) {
  return <ThemeZone colors={dark}>{children}</ThemeZone>;
}

/** Follows the phone's own light or dark setting, like Android's still splash screen does. */
export function SystemZone({ children }: { children: ReactNode }) {
  return <ThemeZone colors={useColorScheme() === 'dark' ? dark : light}>{children}</ThemeZone>;
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/** Builds a style sheet once per theme. Call it outside the component: `const useStyles = themed((c) => ({ ... }))`. */
export function themed<T extends Styles>(build: (colors: Palette) => T): () => T {
  const cache = new Map<Palette, T>();
  return () => {
    const { colors } = useTheme();
    let styles = cache.get(colors);
    if (!styles) {
      styles = StyleSheet.create(build(colors) as Styles) as unknown as T;
      cache.set(colors, styles);
    }
    return styles;
  };
}
