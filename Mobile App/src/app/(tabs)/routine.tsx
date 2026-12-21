import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useRoutine } from '@/data/queries';
import { isDone, periodNow, stepKey, useRoutineLog, type Period } from '@/data/routine-log';
import { useUser } from '@/data/session';
import { StepRow } from '@/features/StepRow';
import { IconButton } from '@/ui/Button';
import { Group } from '@/ui/List';
import { Screen, Section } from '@/ui/Screen';
import { Segments } from '@/ui/Segments';
import { LoadError, Loading, Message, Skeleton } from '@/ui/States';
import { celebrate, tick } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { motion, radius, space } from '@/ui/tokens';

const PERIODS = [
  { value: 'morning', label: 'Morning', icon: 'sun' },
  { value: 'night', label: 'Night', icon: 'moon' },
  { value: 'weekly', label: 'Weekly', icon: 'calendar' },
] as const;

const RESET: Record<Period, string> = {
  morning: 'Starts fresh every day.',
  night: 'Starts fresh every day.',
  weekly: 'Starts fresh every Monday.',
};

export default function RoutineScreen() {
  const router = useRouter();
  const user = useUser();
  const { colors } = useTheme();
  const { data, error, isPending, refetch, fetchStatus } = useRoutine();
  const { log, toggle } = useRoutineLog(user.id);
  const [period, setPeriod] = useState<Period>(periodNow);
  const steps = data?.[period] ?? [];
  const done = steps.filter((step) => isDone(log, period, step)).length;

  return (
    <Screen tab title="Routine" titleRight={<IconButton icon="bell" label="Reminders" onPress={() => router.push('/reminders')} style={{ marginRight: -space.md }} />} onRefresh={refetch} gap={space.xl}>
      <Segments options={PERIODS} value={period} onChange={setPeriod} />
      {data ? (
        steps.length > 0 ? (
          <>
            <Progress done={done} total={steps.length} />
            <Group inset={62}>
              {steps.map((step) => {
                const finished = isDone(log, period, step);
                return (
                  <StepRow
                    key={stepKey(period, step)}
                    step={step}
                    done={finished}
                    onToggle={() => {
                      if (!finished && done === steps.length - 1) celebrate();
                      else tick();
                      toggle(period, step);
                    }}
                  />
                );
              })}
            </Group>
            <Text variant="caption" tone="textFaint">
              {RESET[period]} Stop using anything that irritates your skin.
            </Text>
            {data.focus_areas.length > 0 ? (
              <Section title="Chosen for">
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {data.focus_areas.map((area) => (
                    <View key={area} style={{ backgroundColor: colors.sunken, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 7 }}>
                      <Text variant="label" tone="textSoft">
                        {area}
                      </Text>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}
          </>
        ) : (
          <Message icon="calendar" title="No steps here" body="Your routine has nothing for this part of the day." />
        )
      ) : isPending && fetchStatus !== 'paused' ? (
        <Loading label="Loading your routine">
          <Skeleton height={44} />
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} height={72} round={radius.md} />
          ))}
        </Loading>
      ) : (
        <LoadError fill error={error} onRetry={() => void refetch()} />
      )}
    </Screen>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  const { colors } = useTheme();
  const bar = useAnimatedStyle(() => ({ width: withTiming(`${(done / total) * 100}%`, { duration: motion.slow }) }));
  return (
    <View accessible accessibilityLabel={`${done} of ${total} steps done`} style={{ gap: space.sm }}>
      <Text variant="heading">{done === total ? 'All done' : done === 0 ? `${total} steps` : `${done} of ${total} done`}</Text>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.sunken, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: colors.action }, bar]} />
      </View>
    </View>
  );
}
