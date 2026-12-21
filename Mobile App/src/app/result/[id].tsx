import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { View } from 'react-native';
import { messageOf } from '@/data/errors';
import { isDemo, previousOf } from '@/data/findings';
import { friendlyDate, timeOfDay } from '@/data/format';
import { useDeleteScan, useScan, useScans } from '@/data/queries';
import { CarePlan } from '@/features/result/CarePlan';
import { Results } from '@/features/result/Results';
import { Button, IconButton } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Segments } from '@/ui/Segments';
import { ConfirmSheet } from '@/ui/Sheet';
import { LoadError, Loading, Note, Skeleton } from '@/ui/States';
import { useToast } from '@/ui/Toast';
import { space } from '@/ui/tokens';

export default function ResultScreen() {
  const router = useRouter();
  const toast = useToast();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { data: scan, error, isPending, refetch, fetchStatus } = useScan(id);
  const { data: scans = [] } = useScans();
  const remove = useDeleteScan();
  const [tab, setTab] = useState<'results' | 'care'>('results');
  const [deleting, setDeleting] = useState(false);

  const summary = scans.find((s) => s.id === id);
  const previous = summary && previousOf(scans, summary);
  const changes = scan && previous ? { skin: scan.skin_health_score - previous.skin_health_score, hair: scan.hair_health_score - previous.hair_health_score } : undefined;

  return (
    <Screen
      header={{
        title: scan ? `${friendlyDate(scan.created_at)}, ${timeOfDay(scan.created_at)}` : 'Scan result',
        right: scan ? (
          <>
            <IconButton icon="trash" label="Delete this scan" size={21} onPress={() => setDeleting(true)} />
            <IconButton icon="share" label="Report and sharing" size={21} onPress={() => router.push(`/report/${id}`)} />
          </>
        ) : undefined,
      }}
      onRefresh={refetch}
      view={tab}
      footer={
        scan && tab === 'results' ? (
          <Button title="See your care plan" onPress={() => setTab('care')} />
        ) : scan ? (
          <Button title="Open my routine" onPress={() => router.dismissTo('/routine')} />
        ) : undefined
      }
    >
      {scan ? (
        <>
          <Segments
            value={tab}
            onChange={setTab}
            options={[
              { value: 'results', label: 'Results' },
              { value: 'care', label: 'Care plan' },
            ]}
          />
          {isDemo(scan) ? <Note title="Demo scan">The server made this from a drawing, not from your photos. The scores say nothing about you.</Note> : null}
          {tab === 'results' ? <Results scan={scan} changes={changes} /> : <CarePlan items={scan.recommendations} />}
        </>
      ) : isPending && fetchStatus !== 'paused' ? (
        <Loading label="Loading your result">
          <Skeleton height={52} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xxl, paddingVertical: space.md }}>
            <Skeleton height={148} width={148} round={74} />
            <View style={{ flex: 1, gap: space.lg }}>
              <Skeleton height={56} width="70%" />
              <Skeleton height={56} width="70%" />
            </View>
          </View>
          <Skeleton height={96} />
          <Skeleton height={280} />
        </Loading>
      ) : (
        <LoadError fill error={error} onRetry={() => void refetch()} />
      )}

      <ConfirmSheet
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this scan?"
        body="Its photos, scores and care plan will be deleted from your account, here and on the website. This cannot be undone."
        confirm="Delete scan"
        busy={remove.isPending}
        error={remove.error ? messageOf(remove.error) : null}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => {
              setDeleting(false);
              toast('Scan deleted.');
              if (router.canGoBack()) router.back();
              else router.replace('/');
            },
          })
        }
      />
    </Screen>
  );
}
