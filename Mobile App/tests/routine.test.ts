import { currentLog, dayKey, isDone, nextStep, periodNow, stepKey, toggled, weekKey } from '@/data/routine-log';
import type { Routine, RoutineStep } from '@/data/types';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn() }));

const step = (n: number, name: string): RoutineStep => ({ step: n, category: 'Cleanser', product: { name }, instruction: '' });
const sunday = new Date(2026, 11, 20, 21, 0);
const monday = new Date(2026, 11, 21, 8, 0);

it('starts a week on Monday', () => {
  expect(weekKey(sunday)).toBe('2026-12-14');
  expect(weekKey(monday)).toBe('2026-12-21');
  expect(weekKey(new Date(2027, 0, 1))).toBe('2026-12-28');
});

it('keeps ticks during the same day', () => {
  const log = toggled(currentLog(null, monday), 'morning', 'a');
  expect(currentLog(log, new Date(2026, 11, 21, 23, 59)).daily).toEqual(['a']);
});

it('clears daily ticks the next day but keeps weekly ones', () => {
  const log = toggled(toggled(currentLog(null, monday), 'morning', 'a'), 'weekly', 'w');
  const tomorrow = currentLog(log, new Date(2026, 11, 22, 7, 0));
  expect(tomorrow.daily).toEqual([]);
  expect(tomorrow.weekly).toEqual(['w']);
});

it('clears weekly ticks on Monday', () => {
  const log = toggled(currentLog(null, sunday), 'weekly', 'w');
  expect(currentLog(log, monday).weekly).toEqual([]);
});

it('unticks a step that was ticked', () => {
  const once = toggled(currentLog(null, monday), 'night', 'n');
  expect(toggled(once, 'night', 'n').daily).toEqual([]);
});

it('survives damaged saved data', () => {
  expect(currentLog({ day: dayKey(monday) }, monday)).toEqual({ day: '2026-12-21', week: '2026-12-21', daily: [], weekly: [] });
});

it('does not carry a tick over to a different product', () => {
  const log = toggled(currentLog(null, monday), 'morning', stepKey('morning', step(1, 'Old cleanser')));
  expect(isDone(log, 'morning', step(1, 'Old cleanser'))).toBe(true);
  expect(isDone(log, 'morning', step(1, 'New cleanser'))).toBe(false);
});

it('offers the next open step for this part of the day', () => {
  const routine: Routine = { morning: [step(1, 'a'), step(2, 'b')], night: [step(1, 'n')], weekly: [], focus_areas: [] };
  const log = toggled(currentLog(null, monday), 'morning', stepKey('morning', step(1, 'a')));
  expect(nextStep(routine, log, monday)?.step.product.name).toBe('b');
  expect(nextStep(routine, log, sunday)?.period).toBe('night');
  expect(periodNow(new Date(2026, 1, 1, 2, 0))).toBe('night');
});
