import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { View } from 'react-native';
import { messageOf } from '@/data/errors';
import { shareScansCsv } from '@/data/files';
import { isDemo } from '@/data/findings';
import { inSentence, plural } from '@/data/format';
import { useDeleteAllScans, useDeleteScan, useScans } from '@/data/queries';
import { useUser } from '@/data/session';
import type { ScanSummary } from '@/data/types';
import { ScanRow } from '@/features/ScanRow';
import { Button, IconButton } from '@/ui/Button';
import { Group } from '@/ui/List';
import { Screen, Section } from '@/ui/Screen';
import { ConfirmSheet } from '@/ui/Sheet';
import { LoadError, Loading, Message, Skeleton } from '@/ui/States';
import { useTheme } from '@/ui/theme';
import { useToast } from '@/ui/Toast';
import { radius, space } from '@/ui/tokens';

export default function SavedScans() {
  const router = useRouter();
  const toast = useToast();
  const user = useUser();
  const { colors } = useTheme();
  const { data: scans, error, isPending, refetch, fetchStatus } = useScans();
  const removeOne = useDeleteScan();
  const removeAll = useDeleteAllScans();
  const [target, setTarget] = useState<ScanSummary | null>(null);
  const [everything, setEverything] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await shareScansCsv(user.patient_id);
    } catch (problem) {
      toast(`The export failed. ${messageOf(problem)}`, 'danger');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Screen header={{ title: 'Saved scans' }} onRefresh={refetch}>
      {scans ? (
        scans.length === 0 ? (
          <Message
            fill
            icon="images"
            title="No saved scans"
            body="Your scans and their photos will be listed here."
            action={{ title: 'Take a scan', icon: 'camera', onPress: () => router.push('/scan') }}
            secondary={{ title: 'Try a demo scan', onPress: () => router.push('/scan?demo=1') }}
          />
        ) : (
          <>
            <Section title={plural(scans.length, 'scan')} right={<Button kind="secondary" compact icon="share" title="Export" busy={exporting} onPress={() => void exportCsv()} hint="Shares a CSV file with your dates and scores" />}>
              <Group inset={76}>
                {scans.map((scan) => (
                  <ScanRow
                    key={scan.id}
                    scan={scan}
                    right={<IconButton icon="trash" size={20} color={colors.danger} label={`Delete scan from ${inSentence(scan.created_at)}`} onPress={() => setTarget(scan)} style={{ marginRight: space.sm }} />}
                  />
                ))}
              </Group>
            </Section>
            <View style={{ gap: space.sm }}>
              <Button kind="quiet" title="Try a demo scan" onPress={() => router.push('/scan?demo=1')} />
              <Button kind="danger-quiet" title="Delete all scans" onPress={() => setEverything(true)} />
            </View>
          </>
        )
      ) : isPending && fetchStatus !== 'paused' ? (
        <Loading label="Loading your scans">
          <Skeleton height={250} round={radius.lg} />
        </Loading>
      ) : (
        <LoadError fill error={error} onRetry={() => void refetch()} />
      )}

      <ConfirmSheet
        open={target !== null}
        onClose={() => setTarget(null)}
        title="Delete this scan?"
        body={target ? `The ${isDemo(target) ? 'demo ' : ''}scan from ${inSentence(target.created_at)} will be deleted from your account with its photos and care plan. This cannot be undone.` : ''}
        confirm="Delete scan"
        busy={removeOne.isPending}
        error={removeOne.error ? messageOf(removeOne.error) : null}
        onConfirm={() =>
          target &&
          removeOne.mutate(target.id, {
            onSuccess: () => {
              setTarget(null);
              toast('Scan deleted.');
            },
          })
        }
      />
      <ConfirmSheet
        open={everything}
        onClose={() => setEverything(false)}
        title={`Delete all ${plural(scans?.length ?? 0, 'scan')}?`}
        body="Every scan, photo, score and care plan will be deleted from your account, here and on the website. This cannot be undone."
        confirm="Delete all scans"
        busy={removeAll.isPending}
        error={removeAll.error ? messageOf(removeAll.error) : null}
        onConfirm={() =>
          removeAll.mutate(undefined, {
            onSuccess: () => {
              setEverything(false);
              toast('All scans deleted.');
            },
          })
        }
      />
    </Screen>
  );
}
