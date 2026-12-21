import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { photoSource } from '@/data/api';
import { Icon } from './Icon';
import { Text } from './Text';
import { motion, radius, space } from './tokens';

interface Side {
  url: string;
  label: string;
}

/** Both photos stay still at full size. Only the dividing line moves. */
export function Compare({ before, after }: { before: Side; after: Side }) {
  const [width, setWidth] = useState(0);
  const line = useSharedValue(0.5);
  const start = useSharedValue(0.5);
  const height = width * (4 / 3);

  const drag = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-14, 14])
    .onStart(() => start.set(line.value))
    .onUpdate((event) => line.set(Math.min(1, Math.max(0, start.value + event.translationX / width))));
  const tap = Gesture.Tap().onEnd((event) => line.set(withTiming(event.x / width, { duration: motion.base })));

  const clip = useAnimatedStyle(() => ({ width: line.value * width }));
  const handle = useAnimatedStyle(() => ({ transform: [{ translateX: line.value * width - 24 }] }));
  const photo = { position: 'absolute', left: 0, top: 0, width, height } as const;

  return (
    <GestureDetector gesture={Gesture.Race(drag, tap)}>
      <View
        collapsable={false}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Compare ${before.label} on the left with ${after.label} on the right`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) =>
          line.set(withTiming(Math.min(1, Math.max(0, line.value + (event.nativeEvent.actionName === 'increment' ? 0.2 : -0.2)))))
        }
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#0b1220' }}
      >
        {width > 0 ? (
          <>
            <Image source={photoSource(after.url)} contentFit="cover" cachePolicy="disk" style={photo} />
            <Animated.View style={[{ position: 'absolute', left: 0, top: 0, height, overflow: 'hidden' }, clip]}>
              <Image source={photoSource(before.url)} contentFit="cover" cachePolicy="disk" style={photo} />
            </Animated.View>
            <Tag text={before.label} side="left" />
            <Tag text={after.label} side="right" />
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, height, width: 48, alignItems: 'center', justifyContent: 'center' }, handle]}>
              <View style={{ position: 'absolute', top: 0, bottom: 0, width: 2.5, backgroundColor: '#ffffff' }} />
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffffff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', elevation: 4 }}>
                <View style={{ transform: [{ rotate: '180deg' }], marginRight: -5 }}>
                  <Icon name="next" size={18} color="#0f1c2e" />
                </View>
                <Icon name="next" size={18} color="#0f1c2e" />
              </View>
            </Animated.View>
          </>
        ) : null}
      </View>
    </GestureDetector>
  );
}

function Tag({ text, side }: { text: string; side: 'left' | 'right' }) {
  return (
    <View style={{ position: 'absolute', bottom: space.md, [side]: space.md, backgroundColor: 'rgba(8, 18, 32, 0.72)', borderRadius: radius.full, paddingHorizontal: space.md, paddingVertical: 5, maxWidth: '44%' }}>
      <Text variant="caption" numberOfLines={1} style={{ color: '#ffffff', fontWeight: '500' }}>
        {text}
      </Text>
    </View>
  );
}
