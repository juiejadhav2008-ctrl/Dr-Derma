import { useRouter } from '@/ui/nav';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './Button';
import { OfflineNote } from './States';
import { Text } from './Text';
import { useTheme } from './theme';
import { GUTTER, space } from './tokens';

interface HeaderProps {
  title?: string;
  right?: ReactNode;
  onBack?: () => void;
  close?: boolean;
  line?: boolean;
}

/** Bar for screens opened on top of the tabs. */
export function Header({ title, right, onBack, close, line }: HeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: colors.background,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: line ? colors.line : 'transparent',
      }}
    >
      <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs + 2 }}>
        <IconButton
          icon={close ? 'close' : 'back'}
          label={close ? 'Close' : 'Back'}
          onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        />
        <Text variant="heading" numberOfLines={1} style={{ flex: 1, marginHorizontal: space.xs }}>
          {title}
        </Text>
        {right}
      </View>
    </View>
  );
}

interface ScreenProps {
  children: ReactNode;
  /** Large title for tab screens. Screens on top of the tabs use `header` instead. */
  title?: string;
  titleRight?: ReactNode;
  header?: Omit<HeaderProps, 'line'>;
  /** Stays at the bottom within thumb reach and moves up with the keyboard. */
  footer?: ReactNode;
  onRefresh?: () => Promise<unknown>;
  tab?: boolean;
  gap?: number;
  /** Scrolls back to the top whenever this changes, for screens that swap their whole content. */
  view?: string;
}

export function Screen({ children, title, titleRight, header, footer, onRefresh, tab, gap = space.xxl, view }: ScreenProps) {
  const scroll = useRef<ComponentRef<typeof KeyboardAwareScrollView>>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [view]);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bottom = tab ? 0 : insets.bottom;

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh?.();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header ? (
        <Header {...header} line={scrolled} />
      ) : (
        <View
          style={{
            height: insets.top,
            backgroundColor: colors.background,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: scrolled ? colors.line : 'transparent',
            zIndex: 1,
          }}
        />
      )}
      <KeyboardAwareScrollView
        ref={scroll}
        bottomOffset={footer ? 112 : 24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 4)}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: GUTTER,
          paddingTop: header ? space.sm : space.md,
          paddingBottom: (footer ? space.lg : bottom + space.xxl) + (tab ? space.md : 0),
          gap,
        }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              colors={[colors.action]}
              progressBackgroundColor={colors.surface}
            />
          ) : undefined
        }
      >
        {title ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
            <Text variant="title" style={{ flex: 1 }}>
              {title}
            </Text>
            {titleRight}
          </View>
        ) : null}
        <OfflineNote />
        {children}
      </KeyboardAwareScrollView>
      {footer ? (
        <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
          <View
            style={{
              paddingHorizontal: GUTTER,
              paddingTop: space.md,
              paddingBottom: bottom + space.md,
              gap: space.sm,
              backgroundColor: colors.background,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: colors.line,
            }}
          >
            {footer}
          </View>
        </KeyboardStickyView>
      ) : null}
    </View>
  );
}

/** A titled block of content. */
export function Section({ title, note, right, children }: { title?: string; note?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading">{title}</Text>
            {note ? (
              <Text variant="caption" tone="textFaint">
                {note}
              </Text>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}
