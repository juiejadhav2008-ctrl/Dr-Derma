import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { View } from 'react-native';
import { isDemo } from '@/data/findings';
import { friendlyDate, plural, shortDate, timeOfDay } from '@/data/format';
import { useScans } from '@/data/queries';
import type { ScanSummary } from '@/data/types';
import { ScanRow } from '@/features/ScanRow';
import { Compare } from '@/ui/Compare';
import { Icon } from '@/ui/Icon';
import { Group } from '@/ui/List';
import { Screen, Section } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { LoadError, Loading, Message, Note, Skeleton } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { TrendChart } from '@/ui/TrendChart';
import { radius, space } from '@/ui/tokens';

const CHART_LIMIT = 12;

export default function ProgressScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { data: scans, error, isPending, refetch, fetchStatus } = useScans();
  const real = (scans ?? []).filter((scan) => !isDemo(scan));
  const charted = real.slice(0, CHART_LIMIT).reverse();

  return (
    <Screen tab title="Progress" onRefresh={refetch}>
      {scans ? (
        scans.length === 0 ? (
          <Message
            fill
            icon="progress"
            title="No scans yet"
            body="After two scans you can see how your scores change and compare your photos."
            action={{ title: 'Take a scan', icon: 'camera', onPress: () => router.push('/scan') }}
          />
        ) : (
          <>
            {charted.length >= 2 ? (
              <Section title="Your scores" note={real.length > CHART_LIMIT ? `Last ${CHART_LIMIT} scans` : undefined}>
                <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.lg }}>
                  <TrendChart scans={charted} />
                </View>
              </Section>
            ) : (
              <Note icon="progress" title={real.length === 0 ? 'Two scans show a trend' : 'One more scan shows a trend'}>
                Use the same place and light each time, so the results can be compared.
              </Note>
            )}
            <BeforeAfter scans={real} />
            <Section title="All scans" note={plural(scans.length, 'scan')}>
              <Group inset={76}>
                {scans.map((scan) => (
                  <ScanRow key={scan.id} scan={scan} />
                ))}
              </Group>
            </Section>
          </>
        )
      ) : isPending && fetchStatus !== 'paused' ? (
        <Loading label="Loading your progress">
          <Skeleton height={250} round={radius.lg} />
          <Skeleton height={360} round={radius.lg} />
          <Skeleton height={84} round={radius.lg} />
        </Loading>
      ) : (
        <LoadError fill error={error} onRetry={() => void refetch()} />
      )}
    </Screen>
  );
}

function BeforeAfter({ scans }: { scans: ScanSummary[] }) {
  const withPhoto = scans.filter((scan) => scan.image_front);
  const [beforeId, setBefore] = useState<number | null>(null);
  const [afterId, setAfter] = useState<number | null>(null);
  const [choosing, setChoosing] = useState<'before' | 'after' | null>(null);
  if (withPhoto.length < 2) return null;

  const after = withPhoto.find((s) => s.id === afterId) ?? withPhoto[0]!;
  const before = withPhoto.find((s) => s.id === beforeId && s.id !== after.id) ?? withPhoto.find((s) => s.id !== after.id)!;

  const sameDay = shortDate(before.created_at) === shortDate(after.created_at);
  const when = (scan: ScanSummary) => friendlyDate(scan.created_at) + (sameDay ? `, ${timeOfDay(scan.created_at)}` : '');
  const label = (scan: ScanSummary) => (sameDay ? timeOfDay(scan.created_at) : shortDate(scan.created_at));

  return (
    <Section title="Before and after" note="Drag the line to compare.">
      <Compare
        before={{ url: before.image_front!, label: label(before) }}
        after={{ url: after.image_front!, label: label(after) }}
      />
      {withPhoto.length > 2 ? (
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Pick label="Before" when={when(before)} onPress={() => setChoosing('before')} />
          <Pick label="After" when={when(after)} onPress={() => setChoosing('after')} />
        </View>
      ) : null}
      <Sheet open={choosing !== null} onClose={() => setChoosing(null)} title={choosing === 'before' ? 'Photo on the left' : 'Photo on the right'}>
        <Group inset={76}>
          {withPhoto
            .filter((scan) => scan.id !== (choosing === 'before' ? after.id : before.id))
            .map((scan) => (
              <ScanRow
                key={scan.id}
                scan={scan}
                onPress={() => {
                  if (choosing === 'before') setBefore(scan.id);
                  else setAfter(scan.id);
                  setChoosing(null);
                }}
              />
            ))}
        </Group>
      </Sheet>
    </Section>
  );
}

function Pick({ label, when, onPress }: { label: string; when: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Tap squeeze onPress={onPress} accessibilityLabel={`${label}: ${when}. Change`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.md + 2, borderRadius: radius.md, backgroundColor: colors.sunken }}>
      <View style={{ flex: 1 }}>
        <Text variant="caption" tone="textFaint">
          {label}
        </Text>
        <Text variant="label" numberOfLines={1}>
          {when}
        </Text>
      </View>
      <Icon name="down" size={18} color={colors.textFaint} />
    </Tap>
  );
}
