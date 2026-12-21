import { Image } from 'expo-image';
import { ScrollView, View } from 'react-native';
import type { PhotoField } from '@/data/api';
import { plural } from '@/data/format';
import { useOnline } from '@/data/queries';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Note } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { GUTTER, radius, space } from '@/ui/tokens';
import { ANGLES, type Photos } from './angles';

interface Props {
  photos: Photos;
  problem: { message: string; retakeFront: boolean } | null;
  onEdit: (key: PhotoField) => void;
  onAnalyse: () => void;
}

export function Review({ photos, problem, onEdit, onAnalyse }: Props) {
  const online = useOnline();
  const count = Object.keys(photos).length;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingVertical: space.md, gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title">Check your photos</Text>
          <Text tone="textSoft">Tap a photo to retake it. Extra angles are optional.</Text>
        </View>
        {problem ? <Note tone="danger">{problem.message}</Note> : null}
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Tile angle={ANGLES[0]!} uri={photos.front} onPress={onEdit} style={{ flex: 1.35 }} />
          <View style={{ flex: 1, gap: space.md }}>
            <Tile angle={ANGLES[1]!} uri={photos.left_profile} onPress={onEdit} style={{ flex: 1 }} />
            <Tile angle={ANGLES[2]!} uri={photos.right_profile} onPress={onEdit} style={{ flex: 1 }} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.md, height: 150 }}>
          <Tile angle={ANGLES[3]!} uri={photos.hairline} onPress={onEdit} style={{ flex: 1 }} />
          <Tile angle={ANGLES[4]!} uri={photos.top_scalp} onPress={onEdit} style={{ flex: 1 }} />
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: GUTTER, paddingVertical: space.md, gap: space.sm }}>
        {online ? null : (
          <Text variant="label" tone="textSoft" center>
            You are offline. Connect to the internet to analyse.
          </Text>
        )}
        {problem?.retakeFront || !photos.front ? (
          <Button icon="camera" title={photos.front ? 'Retake front photo' : 'Add a front photo'} onPress={() => onEdit('front')} />
        ) : (
          <Button title={`Analyse ${plural(count, 'photo')}`} disabled={!online} onPress={onAnalyse} />
        )}
      </View>
    </View>
  );
}

function Tile({ angle, uri, onPress, style }: { angle: (typeof ANGLES)[number]; uri: string | undefined; onPress: (key: PhotoField) => void; style: { flex: number } }) {
  const { colors } = useTheme();
  return (
    <Tap
      squeeze
      onPress={() => onPress(angle.key)}
      accessibilityLabel={uri ? `${angle.name}, added. Retake` : `${angle.name}, not added. Add`}
      style={[
        {
          minHeight: 120,
          borderRadius: radius.md,
          overflow: 'hidden',
          backgroundColor: colors.surface,
          borderWidth: uri ? 0 : 1.5,
          borderStyle: 'dashed',
          borderColor: colors.line,
          aspectRatio: angle.key === 'front' ? 3 / 4 : undefined,
        },
        style,
      ]}
    >
      {uri ? (
        <>
          <Image source={{ uri }} contentFit="cover" cachePolicy="none" style={{ position: 'absolute', inset: 0 }} />
          <View style={{ position: 'absolute', left: space.sm, bottom: space.sm, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(7, 13, 23, 0.72)', borderRadius: radius.full, paddingLeft: 8, paddingRight: 11, paddingVertical: 4 }}>
            <Icon name="check" size={14} color={colors.good} weight={3} />
            <Text variant="caption" maxFontSizeMultiplier={1.3}>
              {angle.short}
            </Text>
          </View>
        </>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: space.sm }}>
          <Icon name="plus" size={22} color={colors.textFaint} />
          <Text variant="label" tone="textSoft" center maxFontSizeMultiplier={1.4}>
            {angle.short}
          </Text>
        </View>
      )}
    </Tap>
  );
}
