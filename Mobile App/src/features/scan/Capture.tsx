import { CameraView, type CameraType } from 'expo-camera';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { preparePhoto, removeFile } from '@/data/photo';
import { Button, IconButton } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { BRAND_GRADIENT } from '@/ui/palette';
import { celebrate, Tap, tick } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { GUTTER, radius, space } from '@/ui/tokens';
import { Guide } from './Guide';
import type { Angle } from './angles';

const WHITE = '#ffffff';
const SOFT = '#b6c3d4';
const GLASS = 'rgba(255, 255, 255, 0.13)';
const TIMER_SECONDS = 3;

interface Props {
  angle: Angle;
  cameraAllowed: boolean;
  onUse: (uri: string) => void;
  /** Present on the optional angles only. */
  onSkip?: () => void;
  onFinish?: () => void;
}

export function Capture({ angle, cameraAllowed, onUse, onSkip, onFinish }: Props) {
  const camera = useRef<CameraView>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [facing, setFacing] = useState<CameraType>('front');
  const [ready, setReady] = useState(false);
  const [timer, setTimer] = useState(angle.timer);
  const [count, setCount] = useState<number | null>(null);
  const [working, setWorking] = useState(false);
  const [taken, setTaken] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [inFront, setInFront] = useState(true);
  const flash = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  // The camera is released whenever the app is not on screen
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setInFront(state === 'active');
      if (state !== 'active') setCount(null);
    });
    return () => subscription.remove();
  }, []);

  const keep = async (uri: string) => {
    setWorking(true);
    setProblem(null);
    try {
      const prepared = await preparePhoto(uri);
      removeFile(uri);
      setTaken(prepared);
      celebrate();
    } catch {
      setProblem('This photo could not be read. Please try another one.');
    } finally {
      setWorking(false);
    }
  };

  // State updates a frame late, so a ref stops a fast double tap from taking two photos
  const shooting = useRef(false);
  const shoot = async () => {
    if (shooting.current) return;
    shooting.current = true;
    setWorking(true);
    flash.set(withSequence(withTiming(0.9, { duration: 50 }), withTiming(0, { duration: 220 })));
    try {
      // `mirror` stays off, so left and right are saved the way the server expects
      const photo = await camera.current?.takePictureAsync({ quality: 0.95, shutterSound: false });
      if (photo) await keep(photo.uri);
    } catch {
      setProblem('The camera could not take the photo. Please try again.');
    } finally {
      shooting.current = false;
      setWorking(false);
    }
  };

  useEffect(() => {
    if (count === null) return;
    tick();
    const id = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else {
        setCount(null);
        void shoot();
      }
    }, 1000);
    return () => clearTimeout(id);
    // Only the countdown itself drives this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const pick = async () => {
    setCount(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const photo = result.canceled ? null : result.assets[0];
    if (photo) await keep(photo.uri);
  };

  const retake = () => {
    removeFile(taken ?? undefined);
    setTaken(null);
    setProblem(null);
  };

  // The stage is the largest 3:4 frame that fits, so nothing is cut off on short phones
  const width = Math.min(box.width, box.height * 0.75);
  const height = width / 0.75;
  const live = cameraAllowed && !taken && inFront;

  return (
    <View style={{ flex: 1, gap: space.md }}>
      <View style={{ paddingHorizontal: GUTTER, gap: 4 }}>
        <Text variant="heading" style={{ color: WHITE }}>
          {angle.name}
        </Text>
        <Text variant="label" style={{ color: SOFT, fontWeight: '400', minHeight: 40 }} accessibilityLiveRegion="polite">
          {taken ? 'Is it sharp, and is the light even?' : angle.guide}
        </Text>
      </View>

      <View style={{ flex: 1, marginHorizontal: GUTTER, alignItems: 'center', justifyContent: 'center' }} onLayout={(event) => setBox(event.nativeEvent.layout)}>
        {width > 0 ? (
          <View style={{ width, height, borderRadius: radius.lg + 4, overflow: 'hidden', backgroundColor: '#121c2c' }}>
            {live ? (
              <CameraView
                ref={camera}
                facing={facing}
                animateShutter={false}
                onCameraReady={() => setReady(true)}
                onMountError={() => setProblem('The camera could not start. You can choose a photo instead.')}
                style={{ flex: 1 }}
              />
            ) : null}
            {taken ? (
              <Image source={{ uri: taken }} contentFit="cover" cachePolicy="none" accessible accessibilityLabel={`Your ${angle.name.toLowerCase()} photo`} style={{ flex: 1 }} />
            ) : (
              <View style={{ position: 'absolute', inset: 0 }} pointerEvents="none">
                <Guide angle={angle.key} width={width} height={height} mirrored={facing === 'front'} dim={cameraAllowed ? undefined : 'transparent'} />
              </View>
            )}
            {cameraAllowed && !taken ? (
              <View style={{ position: 'absolute', top: space.sm, right: space.sm }}>
                <Tap
                  squeeze
                  onPress={() => {
                    tick();
                    setTimer((on) => !on);
                  }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: timer }}
                  accessibilityLabel="3 second timer"
                  style={{ height: 48, paddingHorizontal: 14, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: timer ? WHITE : 'rgba(7, 13, 23, 0.6)' }}
                >
                  <Icon name="timer" size={19} color={timer ? '#0f1c2e' : WHITE} />
                  <Text variant="label" maxFontSizeMultiplier={1.2} style={{ color: timer ? '#0f1c2e' : WHITE }}>
                    {timer ? `${TIMER_SECONDS}s` : 'Off'}
                  </Text>
                </Tap>
              </View>
            ) : null}
            {count !== null ? (
              <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
                <Text accessibilityLiveRegion="assertive" maxFontSizeMultiplier={1} style={{ color: WHITE, fontSize: 110, lineHeight: 126, fontWeight: '600' }}>
                  {count}
                </Text>
              </View>
            ) : null}
            {working && !taken ? (
              <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="large" color={WHITE} />
              </View>
            ) : null}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, backgroundColor: WHITE }, flashStyle]} />
          </View>
        ) : null}
      </View>

      {problem ? (
        <Text variant="label" center accessibilityLiveRegion="assertive" style={{ color: '#ffb4bd', paddingHorizontal: GUTTER }}>
          {problem}
        </Text>
      ) : null}

      <View style={{ minHeight: 138, paddingHorizontal: GUTTER, justifyContent: 'flex-end', gap: space.sm }}>
        {taken ? (
          <View style={{ flexDirection: 'row', gap: space.md, paddingBottom: 42 }}>
            <DarkButton title="Retake" onPress={retake} />
            <Button title="Use photo" icon="check" onPress={() => onUse(taken)} style={{ flex: 1.4 }} />
          </View>
        ) : (
          <>
            {cameraAllowed ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.sm }}>
                <IconButton icon="image" label="Choose a photo from this phone" color={WHITE} background={GLASS} onPress={() => void pick()} disabled={working || count !== null} style={{ width: 54, height: 54, borderRadius: 27 }} />
                <Shutter
                  counting={count !== null}
                  disabled={!ready || working}
                  label={count !== null ? 'Stop the timer' : `Take the ${angle.name.toLowerCase()} photo`}
                  onPress={() => {
                    setProblem(null);
                    if (count !== null) setCount(null);
                    else if (timer) setCount(TIMER_SECONDS);
                    else void shoot();
                  }}
                />
                <IconButton
                  icon="flip"
                  label={facing === 'front' ? 'Switch to the back camera' : 'Switch to the front camera'}
                  color={WHITE}
                  background={GLASS}
                  disabled={working || count !== null}
                  onPress={() => {
                    setReady(false);
                    setFacing((side) => (side === 'front' ? 'back' : 'front'));
                  }}
                  style={{ width: 54, height: 54, borderRadius: 27 }}
                />
              </View>
            ) : (
              <Button title="Choose a photo" icon="image" busy={working} onPress={() => void pick()} />
            )}
            <View style={{ height: 48, flexDirection: 'row', justifyContent: 'space-between' }}>
              {onSkip ? <TextButton title="Skip this one" onPress={onSkip} disabled={working} /> : <View />}
              {onFinish ? <TextButton title="Finish now" onPress={onFinish} disabled={working} /> : null}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function Shutter({ onPress, disabled, counting, label }: { onPress: () => void; disabled: boolean; counting: boolean; label: string }) {
  return (
    <Tap squeeze haptic disabled={disabled && !counting} onPress={onPress} accessibilityLabel={label} style={{ opacity: disabled && !counting ? 0.5 : 1 }}>
      <View style={{ width: 82, height: 82, borderRadius: 41, borderWidth: 4, borderColor: WHITE, alignItems: 'center', justifyContent: 'center' }}>
        <LinearGradient
          colors={BRAND_GRADIENT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: counting ? 34 : 64, height: counting ? 34 : 64, borderRadius: counting ? 8 : 32 }}
        />
      </View>
    </Tap>
  );
}

function DarkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Tap squeeze onPress={onPress} accessibilityLabel={title} style={{ flex: 1, minHeight: 54, borderRadius: radius.md, backgroundColor: GLASS, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="subheading" style={{ color: WHITE }}>
        {title}
      </Text>
    </Tap>
  );
}

function TextButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Tap squeeze onPress={onPress} disabled={disabled} accessibilityLabel={title} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: space.sm }}>
      <Text variant="label" style={{ color: WHITE }}>
        {title}
      </Text>
    </Tap>
  );
}
