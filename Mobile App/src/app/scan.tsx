import { useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/ui/nav';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { analysePhotos } from '@/data/analyse';
import { api, type PhotoField } from '@/data/api';
import { ApiError, messageOf } from '@/data/errors';
import { keepForDisplay, removeFile } from '@/data/photo';
import { rememberScan } from '@/data/queries';
import { Analysing } from '@/features/scan/Analysing';
import { ANGLES, type Photos } from '@/features/scan/angles';
import { CameraAsk } from '@/features/scan/CameraAsk';
import { Capture } from '@/features/scan/Capture';
import { Review } from '@/features/scan/Review';
import { IconButton } from '@/ui/Button';
import { ConfirmSheet } from '@/ui/Sheet';
import { celebrate, warnBuzz } from '@/ui/Tap';
import { DarkZone, useTheme } from '@/ui/theme';
import { useToast } from '@/ui/Toast';
import { space } from '@/ui/tokens';

type Stage = 'capture' | 'review' | 'analysing';

export default function ScanScreen() {
  return (
    <DarkZone>
      <StatusBar style="light" />
      <ScanFlow />
    </DarkZone>
  );
}

function ScanFlow() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { demo } = useLocalSearchParams<{ demo?: string }>();
  const [permission, askPermission, checkPermission] = useCameraPermissions();
  const [gallery, setGallery] = useState(false);
  const [stage, setStage] = useState<Stage>(demo ? 'analysing' : 'capture');
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [photos, setPhotos] = useState<Photos>({});
  const [problem, setProblem] = useState<{ message: string; retakeFront: boolean } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const open = useRef(true);
  const latest = useRef(photos);
  useEffect(() => {
    latest.current = photos;
  }, [photos]);

  useEffect(() => {
    open.current = true;
    void api.warmUp();
    return () => {
      open.current = false;
    };
  }, []);

  // Notices when the camera was switched on in the phone settings
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkPermission();
    });
    return () => subscription.remove();
  }, [checkPermission]);

  const tidy = () => Object.values(latest.current).forEach(removeFile);
  const hasPhotos = Object.keys(photos).length > 0;

  const run = useCallback(
    async (send: () => Promise<Awaited<ReturnType<typeof api.scan>>>) => {
      setProblem(null);
      setStage('analysing');
      try {
        const scan = await send();
        await keepForDisplay(latest.current, scan);
        rememberScan(scan);
        Object.values(latest.current).forEach(removeFile);
        if (open.current) {
          celebrate();
          router.replace(`/result/${scan.id}`);
        } else {
          toast('Your scan result is ready.');
        }
      } catch (error) {
        if (!open.current) {
          toast('Your scan could not be finished. Please try again.', 'danger');
          return;
        }
        warnBuzz();
        setProblem({ message: messageOf(error), retakeFront: error instanceof ApiError && error.status === 422 });
        setStage('review');
      }
    },
    [router, toast]
  );

  // The demo has no photos, so it starts by itself and closes if it fails
  const started = useRef(false);
  useEffect(() => {
    if (!demo || started.current) return;
    started.current = true;
    api.demoScan().then(
      (scan) => {
        rememberScan(scan);
        if (open.current) router.replace(`/result/${scan.id}`);
      },
      (error: unknown) => {
        toast(messageOf(error), 'danger');
        if (open.current) router.back();
      }
    );
  }, [demo, router, toast]);

  const leave = () => {
    if (stage !== 'analysing') tidy();
    router.back();
  };
  const back = () => {
    if (stage === 'capture' && editing) {
      setEditing(false);
      setStage('review');
    } else if (stage === 'capture' && index > 0) {
      setIndex(index - 1);
    } else if (stage !== 'analysing' && hasPhotos) {
      setLeaving(true);
    } else {
      leave();
    }
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => subscription.remove();
  });

  const advance = () => {
    if (editing || index === ANGLES.length - 1) {
      setEditing(false);
      setStage('review');
    } else {
      setIndex(index + 1);
    }
  };
  const use = (key: PhotoField, uri: string) => {
    removeFile(photos[key]);
    setPhotos({ ...photos, [key]: uri });
    if (key === 'front') setProblem(null);
    advance();
  };
  const edit = (key: PhotoField) => {
    setIndex(ANGLES.findIndex((angle) => angle.key === key));
    setEditing(true);
    setStage('capture');
  };

  const angle = ANGLES[index]!;
  const cameraAllowed = Boolean(permission?.granted) && !gallery;
  const asking = stage === 'capture' && permission !== null && !permission.granted && !gallery;

  return (
    <View style={{ flex: 1, backgroundColor: '#070d17', paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs + 2, gap: space.md }}>
        <IconButton
          icon={stage === 'capture' && editing ? 'back' : 'close'}
          label={stage === 'capture' && editing ? 'Back to your photos' : 'Close scan'}
          color={colors.text}
          onPress={() => (stage === 'capture' && editing ? back() : stage !== 'analysing' && hasPhotos ? setLeaving(true) : leave())}
        />
        {stage === 'capture' && !asking && !editing ? (
          <View accessible accessibilityLabel={`Photo ${index + 1} of ${ANGLES.length}`} style={{ flex: 1, flexDirection: 'row', gap: 5, marginRight: space.lg }}>
            {ANGLES.map((item, i) => (
              <View key={item.key} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: photos[item.key] ? colors.action : i === index ? '#ffffff' : 'rgba(255,255,255,0.22)' }} />
            ))}
          </View>
        ) : null}
      </View>

      {stage === 'analysing' ? (
        <Analysing photo={photos.front} demo={Boolean(demo)} />
      ) : stage === 'review' ? (
        <Review photos={photos} problem={problem} onEdit={edit} onAnalyse={() => void run(() => analysePhotos(photos))} />
      ) : permission === null ? null : asking ? (
        <CameraAsk blocked={!permission.canAskAgain} onAllow={() => void askPermission()} onGallery={() => setGallery(true)} />
      ) : (
        <Capture
          key={angle.key}
          angle={angle}
          cameraAllowed={cameraAllowed}
          onUse={(uri) => use(angle.key, uri)}
          onSkip={angle.key === 'front' || editing ? undefined : advance}
          onFinish={photos.front && !editing && index < ANGLES.length - 1 ? () => setStage('review') : undefined}
        />
      )}

      <ConfirmSheet
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Leave this scan?"
        body="The photos you took here will be deleted from this phone."
        confirm="Delete photos and leave"
        cancel="Keep going"
        onConfirm={() => {
          setLeaving(false);
          leave();
        }}
      />
    </View>
  );
}
