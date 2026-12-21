import { useRouter } from '@/ui/nav';
import { View } from 'react-native';
import { isDemo, previousOf } from '@/data/findings';
import { friendlyDate, timeOfDay } from '@/data/format';
import { useRoutine, useScans } from '@/data/queries';
import { isDone, nextStep, periodNow, stepKey, useRoutineLog } from '@/data/routine-log';
import { useUser } from '@/data/session';
import type { ScanSummary } from '@/data/types';
import { ScanRow } from '@/features/ScanRow';
import { CheckCircle } from '@/features/StepRow';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Group } from '@/ui/List';
import { Screen, Section } from '@/ui/Screen';
import { ScoreFigure, ScoreRings } from '@/ui/Scores';
import { LoadError, Loading, Skeleton } from '@/ui/States';
import { celebrate, Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

const greeting = (hour: number) => (hour < 4 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

export default function Home() {
  const router = useRouter();
  const user = useUser();
  const scans = useScans();
  const routine = useRoutine();
  const latest = scans.data?.[0];

  return (
    <Screen
      tab
      title={`${greeting(new Date().getHours())}, ${user.username}`}
      onRefresh={() => Promise.all([scans.refetch(), routine.refetch()])}
    >
      {latest ? (
        <>
          <LatestScan scan={latest} scans={scans.data!} />
          <NextStep />
          <AskRow />
          {scans.data!.length > 1 ? (
            <Section title="Earlier scans" right={<Button kind="quiet" compact title="See all" onPress={() => router.navigate('/progress')} style={{ marginRight: -space.lg }} />}>
              <Group>
                {scans.data!.slice(1, 4).map((scan) => (
                  <ScanRow key={scan.id} scan={scan} />
                ))}
              </Group>
            </Section>
          ) : null}
        </>
      ) : scans.data ? (
        <FirstScan />
      ) : scans.isPending && scans.fetchStatus !== 'paused' ? (
        <Loading label="Loading your scans">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xxl, paddingVertical: space.md }}>
            <Skeleton height={148} width={148} round={74} />
            <View style={{ flex: 1, gap: space.lg }}>
              <Skeleton height={56} width="70%" />
              <Skeleton height={56} width="70%" />
            </View>
          </View>
          <Skeleton height={54} round={radius.md} />
          <Skeleton height={110} round={radius.lg} />
          <Skeleton height={72} round={radius.lg} />
        </Loading>
      ) : (
        <LoadError fill error={scans.error} onRetry={() => void scans.refetch()} />
      )}
    </Screen>
  );
}

function LatestScan({ scan, scans }: { scan: ScanSummary; scans: ScanSummary[] }) {
  const router = useRouter();
  const previous = previousOf(scans, scan);
  return (
    <View style={{ gap: space.xl }}>
      <Text variant="label" tone="textSoft">
        {isDemo(scan) ? 'Demo scan' : 'Latest scan'} · {friendlyDate(scan.created_at)}, {timeOfDay(scan.created_at)}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xxl }}>
        <ScoreRings skin={scan.skin_health_score} hair={scan.hair_health_score} />
        <View style={{ flex: 1, gap: space.lg }}>
          <ScoreFigure kind="skin" value={scan.skin_health_score} change={previous && scan.skin_health_score - previous.skin_health_score} />
          <ScoreFigure kind="hair" value={scan.hair_health_score} change={previous && scan.hair_health_score - previous.hair_health_score} />
        </View>
      </View>
      <Button title="See full result" onPress={() => router.push(`/result/${scan.id}`)} />
    </View>
  );
}

/** One step at a time: tick it here and the next one appears. */
function NextStep() {
  const router = useRouter();
  const user = useUser();
  const { colors } = useTheme();
  const { data: routine } = useRoutine();
  const { log, toggle } = useRoutineLog(user.id);
  if (!routine) return null;
  const period = periodNow();
  const steps = routine[period];
  if (steps.length === 0) return null;
  const next = nextStep(routine, log);
  const done = steps.filter((step) => isDone(log, period, step)).length;
  const name = period === 'morning' ? 'Morning routine' : 'Night routine';

  return (
    <Section title={name} right={<Text variant="label" tone="textFaint">{`${done} of ${steps.length}`}</Text>}>
      <Group>
        {next ? (
          <View key={stepKey(period, next.step)} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <CheckCircle
              done={false}
              label={`Mark ${next.step.product?.name ?? next.step.category} as done`}
              onPress={() => {
                celebrate();
                toggle(period, next.step);
              }}
            />
            <Tap onPress={() => router.navigate('/routine')} accessibilityLabel={`Next step: ${next.step.category}, ${next.step.product?.name ?? ''}. Open routine`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg, paddingRight: space.lg }}>
              <View style={{ flex: 1, gap: 1 }}>
                <Text variant="caption" tone="textFaint">
                  {next.step.category}
                </Text>
                <Text variant="subheading">{next.step.product?.name ?? next.step.category}</Text>
              </View>
              <Icon name="next" size={18} color={colors.textFaint} />
            </Tap>
          </View>
        ) : (
          <Tap onPress={() => router.navigate('/routine')} accessibilityLabel={`${name} finished. Open routine`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
            <Icon name="checkCircle" size={24} color={colors.good} />
            <Text variant="subheading" style={{ flex: 1 }}>
              All done for {period === 'morning' ? 'this morning' : 'tonight'}
            </Text>
            <Icon name="next" size={18} color={colors.textFaint} />
          </Tap>
        )}
      </Group>
    </Section>
  );
}

function AskRow() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Tap
      onPress={() => router.push('/chat')}
      accessibilityLabel="Ask the assistant a question"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.sunken, borderRadius: radius.lg, overflow: 'hidden', paddingHorizontal: space.lg, minHeight: 60 }}
    >
      <Icon name="chat" size={22} color={colors.action} />
      <Text style={{ flex: 1 }}>Ask about skin, hair or products</Text>
      <Icon name="next" size={18} color={colors.textFaint} />
    </Tap>
  );
}

function FirstScan() {
  const router = useRouter();
  const { colors } = useTheme();
  const steps = ['Take a photo of your face. You can add four more angles.', 'Get a skin score, a hair score and what stood out.', 'Follow a routine made for your result.'];
  return (
    <View style={{ flex: 1, gap: space.xxl }}>
      <Text tone="textSoft" style={{ marginTop: -space.lg }}>
        Start with your first scan. One photo is enough.
      </Text>
      <View style={{ gap: space.xl }}>
        {steps.map((text, index) => (
          <View key={text} style={{ flexDirection: 'row', gap: space.lg }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.skinTint, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="label" tone="skin" maxFontSizeMultiplier={1.2} style={{ fontWeight: '600' }}>
                {index + 1}
              </Text>
            </View>
            <Text style={{ flex: 1, paddingTop: 5 }}>{text}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: space.sm }}>
        <Button title="Take your first scan" icon="camera" onPress={() => router.push('/scan')} />
        <Button kind="quiet" title="Try a demo scan" onPress={() => router.push('/scan?demo=1')} hint="Shows an example result without using the camera" />
      </View>
      <AskRow />
    </View>
  );
}
