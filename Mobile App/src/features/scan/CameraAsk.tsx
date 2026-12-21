import { Linking, ScrollView, View } from 'react-native';
import { Button } from '@/ui/Button';
import { Icon, type IconName } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { GUTTER, space } from '@/ui/tokens';

const POINTS: { icon: IconName; text: string }[] = [
  { icon: 'camera', text: 'The camera is used only on this screen, and only when you take a photo.' },
  { icon: 'lock', text: 'Your photos go to your Dr.Derma account. Only you and the Dr.Derma admins can open them.' },
  { icon: 'trash', text: 'You can delete any scan and its photos at any time.' },
];

interface Props {
  /** Android stops showing its question after two refusals. Then only the settings can change it. */
  blocked: boolean;
  onAllow: () => void;
  onGallery: () => void;
}

export function CameraAsk({ blocked, onAllow, onGallery }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, paddingHorizontal: GUTTER }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: space.xxl, paddingVertical: space.xl }}>
        <View style={{ gap: space.md }}>
          <Text variant="title">{blocked ? 'Camera access is off' : 'Let’s take your photos'}</Text>
          <Text tone="textSoft">
            {blocked
              ? 'Turn on the camera for Dr.Derma in your phone settings, or choose photos you already have.'
              : 'You need one photo of your face. Four more angles are optional and give a fuller result.'}
          </Text>
        </View>
        <View style={{ gap: space.lg }}>
          {POINTS.map((point) => (
            <View key={point.icon} style={{ flexDirection: 'row', gap: space.lg }}>
              <Icon name={point.icon} size={22} color={colors.action} />
              <Text variant="label" tone="textSoft" style={{ flex: 1, fontWeight: '400' }}>
                {point.text}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={{ gap: space.sm, paddingBottom: space.md }}>
        {blocked ? <Button title="Open settings" icon="settings" onPress={() => void Linking.openSettings()} /> : <Button title="Use the camera" icon="camera" onPress={onAllow} />}
        <Button kind="secondary" title="Choose photos instead" icon="images" onPress={onGallery} />
      </View>
    </View>
  );
}
