import { Image } from 'expo-image';
import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { photoSource } from '@/data/api';
import { queryClient } from '@/data/query-client';
import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from './theme';
import { motion, radius } from './tokens';

interface Props {
  url: string | null | undefined;
  label: string;
  style?: StyleProp<ViewStyle>;
  round?: number;
  fit?: 'cover' | 'contain';
  small?: boolean;
}

let lastRefresh = 0;

/** When a photo link has expired, asks for fresh links, but never in a loop. */
function refreshLinks() {
  if (Date.now() - lastRefresh < 30_000) return;
  lastRefresh = Date.now();
  void queryClient.invalidateQueries({ queryKey: ['scans'] });
  void queryClient.invalidateQueries({ queryKey: ['scan'] });
}

export const ScanPhoto = memo(function ScanPhoto({ url, label, style, round = radius.md, fit = 'cover', small }: Props) {
  const { colors } = useTheme();
  const source = photoSource(url);
  return (
    <View style={[{ backgroundColor: colors.sunken, borderRadius: round, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {source ? (
        <Image
          source={source}
          contentFit={fit}
          cachePolicy="disk"
          recyclingKey={source.cacheKey}
          transition={{ duration: motion.base, skipOnCacheHit: 'all' }}
          onError={refreshLinks}
          accessible
          accessibilityLabel={label}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <View accessible accessibilityLabel={`${label}, not available`} style={{ alignItems: 'center', gap: 6, padding: 8 }}>
          <Icon name="image" size={small ? 18 : 26} color={colors.textFaint} />
          {small ? null : (
            <Text variant="caption" tone="textFaint" center>
              Photo not available
            </Text>
          )}
        </View>
      )}
    </View>
  );
});
