import { useState } from 'react';
import { View } from 'react-native';
import type { RoutineStep } from '@/data/types';
import { Icon } from '@/ui/Icon';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';
import { ProductLine } from './result/CarePlan';

export function CheckCircle({ done, label, onPress }: { done: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Tap squeeze onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={label} style={{ width: 62, minHeight: 62, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: done ? 0 : 2, borderColor: colors.textFaint, backgroundColor: done ? colors.action : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {done ? <Icon name="check" size={17} color={colors.onAction} weight={3} /> : null}
      </View>
    </Tap>
  );
}

/** Tick on the left, details open on the right, so neither is triggered by accident. */
export function StepRow({ step, done, onToggle }: { step: RoutineStep; done: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const name = step.product?.name ?? step.category;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <CheckCircle done={done} label={`${step.category}: ${name}`} onPress={onToggle} />
        <Tap onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} accessibilityLabel={`How to use ${name}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md + 2, paddingRight: space.lg }}>
          <View style={{ flex: 1, gap: 1 }}>
            <Text variant="caption" tone="textFaint">
              {step.category}
              {step.day ? ` · ${step.day}` : ''}
            </Text>
            <Text variant="subheading" tone={done ? 'textFaint' : 'text'}>
              {name}
            </Text>
          </View>
          <Icon name={open ? 'up' : 'down'} size={18} color={colors.textFaint} />
        </Tap>
      </View>
      {open ? (
        <View style={{ paddingLeft: 62, paddingRight: space.lg, paddingBottom: space.lg, gap: space.md }}>
          <Text variant="label" tone="textSoft" style={{ fontWeight: '400', lineHeight: 22 }}>
            {step.instruction}
          </Text>
          {step.product ? <ProductLine product={step.product} nameless /> : null}
        </View>
      ) : null}
    </View>
  );
}
