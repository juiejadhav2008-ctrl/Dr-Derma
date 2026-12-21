import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { hairFindings, lightingAdvice, lightingOf, skinFindings, type Finding } from '@/data/findings';
import type { ScanDetail } from '@/data/types';
import { Icon } from '@/ui/Icon';
import { Group } from '@/ui/List';
import { ScanPhoto } from '@/ui/ScanPhoto';
import { FindingRow, ScoreFigure, ScoreRings } from '@/ui/Scores';
import { Section } from '@/ui/Screen';
import { Segments } from '@/ui/Segments';
import { Note } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { GUTTER, radius, space } from '@/ui/tokens';
import { PhotoViewer } from './PhotoViewer';

const ANGLE_LABELS = { front: 'Front', left: 'Left side', right: 'Right side', hairline: 'Hairline', top_scalp: 'Top of head' } as const;

export function Results({ scan, changes }: { scan: ScanDetail; changes?: { skin: number; hair: number } }) {
  const lighting = lightingAdvice(lightingOf(scan));
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xxl }}>
        <ScoreRings skin={scan.skin_health_score} hair={scan.hair_health_score} />
        <View style={{ flex: 1, gap: space.lg }}>
          <ScoreFigure kind="skin" value={scan.skin_health_score} change={changes?.skin} />
          <ScoreFigure kind="hair" value={scan.hair_health_score} change={changes?.hair} />
        </View>
      </View>

      <EstimateNote trained={scan.is_trained_ml} />
      <Photos scan={scan} />
      <Findings title="Skin" kind="skin" findings={skinFindings(scan.skin_analysis)} />
      <Findings title="Hair and scalp" kind="hair" findings={hairFindings(scan.hair_analysis)} />
      {lighting ? (
        <Section title="Photo quality">
          <Note tone={lighting.good ? 'good' : 'warn'} icon="sun">
            {lighting.messages.join(' ')} Light, makeup and camera quality can all change a score.
          </Note>
        </Section>
      ) : null}
    </>
  );
}

export function EstimateNote({ trained }: { trained?: boolean }) {
  return (
    <Note title="An estimate, not a diagnosis">
      {trained
        ? 'An AI model made these results from your photos. '
        : 'Made from simple image measurements, not a trained medical AI. The accuracy has not been tested. '}
      See a dermatologist about anything that worries you.
    </Note>
  );
}

function Photos({ scan }: { scan: ScanDetail }) {
  const { colors } = useTheme();
  const heatmap = scan.skin_analysis?.heatmap_data;
  const front = scan.images.front;
  const [view, setView] = useState<'marked' | 'photo'>(heatmap ? 'marked' : 'photo');
  const [open, setOpen] = useState<{ url: string; label: string } | null>(null);
  const shown = view === 'marked' && heatmap ? { url: heatmap, label: 'Marked areas' } : front ? { url: front, label: 'Front photo' } : null;
  const others = (['left', 'right', 'hairline', 'top_scalp'] as const).filter((key) => scan.images[key]);

  if (!shown && others.length === 0) {
    return scan.media_unavailable_message ? <Note icon="image">The photos for this scan are no longer stored. The scores and care plan are still here.</Note> : null;
  }
  return (
    <Section title="Your photos">
      {heatmap && front ? (
        <Segments
          value={view}
          onChange={setView}
          options={[
            { value: 'marked', label: 'Marked areas' },
            { value: 'photo', label: 'Original' },
          ]}
        />
      ) : null}
      {shown ? (
        <Tap ripple={false} onPress={() => setOpen(shown)} accessibilityLabel={`${shown.label}. Open full screen`}>
          <ScanPhoto url={shown.url} label={shown.label} round={radius.lg} style={{ width: '100%', aspectRatio: 4 / 5 }} />
          <View style={{ position: 'absolute', right: space.md, bottom: space.md, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(7, 13, 23, 0.65)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="expand" size={18} color="#ffffff" />
          </View>
        </Tap>
      ) : null}
      {shown?.label === 'Marked areas' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs }}>
          {[
            ['#ef4444', 'Redness'],
            ['#22c3d6', 'Texture'],
            ['#f59e0b', 'Pigmentation'],
          ].map(([color, label]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
              <Text variant="caption" tone="textSoft">
                {label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {others.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GUTTER }} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: space.md }}>
          {others.map((key) => (
            <Tap key={key} squeeze onPress={() => setOpen({ url: scan.images[key]!, label: ANGLE_LABELS[key] })} accessibilityLabel={`${ANGLE_LABELS[key]}. Open full screen`} style={{ gap: 6 }}>
              <ScanPhoto url={scan.images[key]} label={ANGLE_LABELS[key]} small style={{ width: 92, height: 122 }} />
              <Text variant="caption" center style={{ color: colors.textSoft }}>
                {ANGLE_LABELS[key]}
              </Text>
            </Tap>
          ))}
        </ScrollView>
      ) : null}
      <PhotoViewer photo={open} onClose={() => setOpen(null)} />
    </Section>
  );
}

/** Shows what stands out first. Everything that came back clear is folded into one line. */
function Findings({ title, kind, findings }: { title: string; kind: 'skin' | 'hair'; findings: Finding[] }) {
  const { colors } = useTheme();
  const [all, setAll] = useState(false);
  if (findings.length === 0) return null;
  const marked = findings.filter((f) => f.level !== 'Clear');
  const clear = findings.filter((f) => f.level === 'Clear');

  return (
    <Section title={title} note={marked.length ? 'Strongest first' : undefined}>
      <Group>
        {marked.map((f) => (
          <FindingRow key={f.key} finding={f} kind={kind} />
        ))}
        {clear.length > 0 ? (
          <Tap
            onPress={() => setAll(!all)}
            accessibilityState={{ expanded: all }}
            accessibilityLabel={`${clear.length} clear: ${clear.map((f) => f.name).join(', ')}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md + 2, minHeight: 58 }}
          >
            <Icon name="checkCircle" size={21} color={colors.good} />
            <View style={{ flex: 1 }}>
              <Text>{marked.length ? `${clear.length} clear` : 'All clear'}</Text>
              {all ? null : (
                <Text variant="caption" tone="textFaint">
                  {clear.map((f) => f.name).join(', ')}
                </Text>
              )}
            </View>
            <Icon name={all ? 'up' : 'down'} size={18} color={colors.textFaint} />
          </Tap>
        ) : null}
        {all ? clear.map((f) => <FindingRow key={f.key} finding={f} kind={kind} />) : null}
      </Group>
    </Section>
  );
}
