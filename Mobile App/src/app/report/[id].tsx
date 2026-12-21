import { printAsync } from 'expo-print';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/data/api';
import { messageOf } from '@/data/errors';
import { shareReportPdf } from '@/data/files';
import { hairFindings, isDemo, skinFindings, type Finding } from '@/data/findings';
import { fullDate, plural, timeOfDay } from '@/data/format';
import { useOnline, useScan } from '@/data/queries';
import { useUser } from '@/data/session';
import type { AngleReport } from '@/data/types';
import { EstimateNote } from '@/features/result/Results';
import { Button } from '@/ui/Button';
import { Group, Row } from '@/ui/List';
import { Screen, Section } from '@/ui/Screen';
import { LoadError, Loading, Note, Skeleton } from '@/ui/States';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { radius, space } from '@/ui/tokens';

const ANGLES = [
  ['front', 'Front'],
  ['left', 'Left side'],
  ['right', 'Right side'],
  ['hairline', 'Hairline'],
  ['top_scalp', 'Top of head'],
] as const;

const angleStatus = (angle: AngleReport | undefined): string => {
  if (angle?.status === 'analyzed') return 'Checked';
  if (angle?.status === 'unclear') return 'Too unclear';
  if (angle?.status === 'legacy_recorded') return 'Older scan';
  return 'Not taken';
};

const summary = (findings: Finding[]): string => {
  const marked = findings.filter((f) => f.level !== 'Clear');
  return marked.length ? marked.map((f) => `${f.name} (${f.level.toLowerCase()})`).join(', ') : 'All clear';
};

export default function ReportScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const user = useUser();
  const online = useOnline();
  const toast = useToast();
  const { data: scan, error, isPending, refetch, fetchStatus } = useScan(id);
  const [busy, setBusy] = useState<'share' | 'print' | null>(null);

  const run = async (kind: 'share' | 'print') => {
    setBusy(kind);
    try {
      if (kind === 'share') await shareReportPdf(id);
      else await printAsync({ html: await api.reportHtml(id) });
    } catch (problem) {
      toast(kind === 'share' ? `The PDF could not be made. ${messageOf(problem)}` : `Could not print. ${messageOf(problem)}`, 'danger');
    } finally {
      setBusy(null);
    }
  };

  const angles = scan?.multi_angle_analysis?.angles;
  return (
    <Screen
      header={{ title: 'Report' }}
      footer={
        scan ? (
          <>
            {online ? null : (
              <Text variant="label" tone="textSoft" center>
                You are offline. The PDF needs the internet.
              </Text>
            )}
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <Button kind="secondary" title="Print" disabled={!online || busy !== null} busy={busy === 'print'} onPress={() => void run('print')} style={{ flex: 1 }} />
              <Button title="Share PDF" icon="share" disabled={!online || busy !== null} busy={busy === 'share'} onPress={() => void run('share')} style={{ flex: 1.7 }} />
            </View>
          </>
        ) : undefined
      }
    >
      {scan ? (
        <>
          {isDemo(scan) ? <Note title="Demo scan">This report is an example. It is not about you.</Note> : null}
          <Group>
            <Row title="Name" value={user.username} />
            <Row title="Patient ID" value={user.patient_id} />
            <Row title="Scan" value={`${fullDate(scan.created_at)}, ${timeOfDay(scan.created_at)}`} />
            <Row title="Skin score" value={`${scan.skin_health_score} of 100`} />
            <Row title="Hair score" value={`${scan.hair_health_score} of 100`} />
          </Group>
          <Section title="Findings">
            <Group>
              <Row title="Skin" note={summary(skinFindings(scan.skin_analysis))} />
              <Row title="Hair and scalp" note={summary(hairFindings(scan.hair_analysis))} />
              <Row title="Care plan" note={scan.recommendations.length ? scan.recommendations.map((r) => r.problem).join(', ') : 'No extra care suggested'} />
            </Group>
          </Section>
          {angles ? (
            <Section title="Photos used" note={plural(Object.values(angles).filter((a) => a.status === 'analyzed').length, 'angle')}>
              <Group>
                {ANGLES.map(([key, label]) => (
                  <Row key={key} title={label} value={angleStatus(angles[key])} />
                ))}
              </Group>
            </Section>
          ) : null}
          <EstimateNote trained={scan.is_trained_ml} />
        </>
      ) : isPending && fetchStatus !== 'paused' ? (
        <Loading label="Loading the report">
          <Skeleton height={290} round={radius.lg} />
          <Skeleton height={190} round={radius.lg} />
        </Loading>
      ) : (
        <LoadError fill error={error} onRetry={() => void refetch()} />
      )}
    </Screen>
  );
}
