import { useRouter } from '@/ui/nav';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { isDemo } from '@/data/findings';
import { friendlyDate, inSentence, timeOfDay } from '@/data/format';
import type { ScanSummary } from '@/data/types';
import { ScanPhoto } from '@/ui/ScanPhoto';
import { Key } from '@/ui/Scores';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { radius, space } from '@/ui/tokens';

export function ScanRow({ scan, right, onPress }: { scan: ScanSummary; right?: ReactNode; onPress?: () => void }) {
  const router = useRouter();
  const when = `${friendlyDate(scan.created_at)}, ${timeOfDay(scan.created_at)}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Tap
        onPress={onPress ?? (() => router.push(`/result/${scan.id}`))}
        accessibilityLabel={`${isDemo(scan) ? 'Demo scan' : 'Scan'} from ${inSentence(scan.created_at)}. Skin ${scan.skin_health_score}, hair ${scan.hair_health_score}`}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}
      >
        <ScanPhoto url={scan.image_front} label="Scan photo" small round={radius.sm} style={{ width: 48, height: 60 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="label">
            {when}
            {isDemo(scan) ? ' · Demo' : ''}
          </Text>
          <View style={{ flexDirection: 'row', gap: space.lg }}>
            <Score kind="skin" value={scan.skin_health_score} />
            <Score kind="hair" value={scan.hair_health_score} />
          </View>
        </View>
      </Tap>
      {right}
    </View>
  );
}

function Score({ kind, value }: { kind: 'skin' | 'hair'; value: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Key kind={kind} />
      <Text variant="label" tone="textSoft" style={{ fontVariant: ['tabular-nums'] }}>
        {kind === 'skin' ? 'Skin' : 'Hair'} {value}
      </Text>
    </View>
  );
}
