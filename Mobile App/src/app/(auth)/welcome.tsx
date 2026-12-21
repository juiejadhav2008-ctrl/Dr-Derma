import { useRouter } from '@/ui/nav';
import { useEffect } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/data/session';
import { BrandMark } from '@/ui/Brand';
import { BrandRings } from '@/ui/BrandRings';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { height, width } = useWindowDimensions();
  const art = Math.min(width * 0.74, height * 0.36);
  const { expired } = useSession();

  // After the 7-day sign-in ends, go straight to sign-in, which explains what happened
  useEffect(() => {
    if (expired) router.push('/sign-in');
  }, [expired, router]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.xl, paddingHorizontal: space.xxl }}>
        <View style={{ flex: 1, minHeight: art + 24, alignItems: 'center', justifyContent: 'center' }}>
          <BrandRings size={art} />
          <View style={{ position: 'absolute' }}>
            <BrandMark size={art * 0.34} />
          </View>
        </View>
        <View style={{ gap: space.md, paddingTop: space.xl }}>
          <Text variant="label" tone="action">
            Dr.Derma
          </Text>
          <Text variant="title" style={{ fontSize: 32, lineHeight: 38 }}>
            See how your skin and hair are doing
          </Text>
          <Text tone="textSoft">Take a few guided photos. Get a skin score, a hair score and a care routine that fits you.</Text>
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xxl, paddingTop: space.xl, paddingBottom: insets.bottom + space.lg, gap: space.sm }}>
        <Button title="Create account" onPress={() => router.push('/sign-up')} />
        <Button kind="secondary" title="I already have an account" onPress={() => router.push('/sign-in')} />
        <Text variant="caption" tone="textFaint" center style={{ paddingTop: space.sm }}>
          Scores are estimates, not a medical diagnosis.
        </Text>
      </View>
    </View>
  );
}
