import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useWindowDimensions, Modal, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { photoSource } from '@/data/api';
import { IconButton } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { space } from '@/ui/tokens';

interface Props {
  photo: { url: string; label: string } | null;
  onClose: () => void;
}

/** Full-screen photo. Pinch or double tap to zoom, drag to move around. */
export function PhotoViewer({ photo, onClose }: Props) {
  // Android's full-screen window copies the status bar colours once, as it opens. Light icons
  // are switched on first, or the clock stays dark on the black background in the light theme.
  const [ready, setReady] = useState<Props['photo']>(null);
  useEffect(() => {
    if (!photo) return;
    const wait = setTimeout(() => setReady(photo), 80);
    return () => {
      clearTimeout(wait);
      setReady(null);
    };
  }, [photo]);
  const shown = photo && ready === photo ? photo : null;

  return (
    <>
      {photo ? <StatusBar style="light" /> : null}
      <Modal visible={shown !== null} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#05090f' }}>{shown ? <Zoom photo={shown} onClose={onClose} /> : null}</GestureHandlerRootView>
      </Modal>
    </>
  );
}

function Zoom({ photo, onClose }: { photo: { url: string; label: string }; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scale = useSharedValue(1);
  const from = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);

  const limit = (value: number, size: number, zoom: number) => {
    'worklet';
    const room = (size * (zoom - 1)) / 2;
    return Math.min(room, Math.max(-room, value));
  };
  const pinch = Gesture.Pinch()
    .onStart(() => from.set(scale.value))
    .onUpdate((event) => scale.set(Math.min(5, Math.max(1, from.value * event.scale))))
    .onEnd(() => {
      x.set(withTiming(limit(x.value, width, scale.value)));
      y.set(withTiming(limit(y.value, height, scale.value)));
    });
  const pan = Gesture.Pan()
    .onStart(() => {
      fromX.set(x.value);
      fromY.set(y.value);
    })
    .onUpdate((event) => {
      x.set(limit(fromX.value + event.translationX, width, scale.value));
      y.set(limit(fromY.value + event.translationY, height, scale.value));
    });
  const twice = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      scale.set(withTiming(scale.value > 1 ? 1 : 2.5));
      x.set(withTiming(0));
      y.set(withTiming(0));
    });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));

  return (
    <>
      <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, twice)}>
        <Animated.View collapsable={false} style={[{ flex: 1 }, style]}>
          <Image source={photoSource(photo.url)} contentFit="contain" cachePolicy="disk" accessible accessibilityLabel={photo.label} style={{ flex: 1 }} />
        </Animated.View>
      </GestureDetector>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top, paddingBottom: space.xs, paddingHorizontal: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: 'rgba(5, 9, 15, 0.62)' }}>
        <IconButton icon="close" label="Close photo" color="#ffffff" onPress={onClose} />
        <Text variant="subheading" style={{ color: '#ffffff' }}>
          {photo.label}
        </Text>
      </View>
    </>
  );
}
