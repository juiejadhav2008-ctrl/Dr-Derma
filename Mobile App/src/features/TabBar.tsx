import { LinearGradient } from 'expo-linear-gradient';
import { type Tabs } from 'expo-router';
import { useRouter } from '@/ui/nav';
import { Fragment, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/ui/Icon';
import { BRAND_GRADIENT } from '@/ui/palette';
import { Tap, tick } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, IconName> = { index: 'home', routine: 'routine', progress: 'progress', profile: 'profile' };

export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.line,
        paddingBottom: insets.bottom,
        paddingHorizontal: 6,
      }}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const title = descriptors[route.key]?.options.title ?? route.name;
        const ink = focused ? colors.action : colors.textFaint;
        return (
          <Fragment key={route.key}>
            {index === 2 ? <ScanButton onPress={() => router.push('/scan')} /> : null}
            <Tap
              ripple={false}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={title}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  tick();
                  navigateToTab(route.key);
                }
              }}
              style={{ flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 3 }}
            >
              <Icon name={ICONS[route.name] ?? 'home'} size={23} color={ink} weight={focused ? 2.3 : 1.9} />
              <Text variant="caption" maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ color: ink, fontSize: 12, lineHeight: 15, fontWeight: focused ? '600' : '500' }}>
                {title}
              </Text>
            </Tap>
          </Fragment>
        );
      })}
    </View>
  );
}

function ScanButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: 80, alignItems: 'center' }}>
      <Tap
        squeeze
        haptic
        onPress={onPress}
        accessibilityLabel="New scan"
        style={{ marginTop: -24, width: 62, height: 62, borderRadius: 31, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
      >
        <LinearGradient colors={BRAND_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="camera" size={25} color="#ffffff" />
        </LinearGradient>
      </Tap>
      <Text variant="caption" maxFontSizeMultiplier={1.2} style={{ color: colors.textFaint, fontSize: 12, lineHeight: 15, fontWeight: '500', marginTop: -1 }} importantForAccessibility="no" accessible={false}>
        Scan
      </Text>
    </View>
  );
}
