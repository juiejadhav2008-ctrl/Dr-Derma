import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Routine, RoutineStep } from './types';

export type Period = 'morning' | 'night' | 'weekly';

export interface RoutineLog {
  day: string;
  week: string;
  daily: string[];
  weekly: string[];
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** A week starts on Monday and is named after that Monday. */
export function weekKey(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  return dayKey(monday);
}

/** Yesterday's ticks and last week's ticks are dropped, whatever else is still current is kept. */
export function currentLog(saved: Partial<RoutineLog> | null, now: Date): RoutineLog {
  const day = dayKey(now);
  const week = weekKey(now);
  return {
    day,
    week,
    daily: saved?.day === day ? (saved.daily ?? []) : [],
    weekly: saved?.week === week ? (saved.weekly ?? []) : [],
  };
}

/** Includes the product, so a tick does not move to a different step when a new scan changes the routine. */
export const stepKey = (period: Period, step: RoutineStep): string => `${period}:${step.step}:${step.product?.name ?? step.category}`;

export function toggled(log: RoutineLog, period: Period, key: string): RoutineLog {
  const field = period === 'weekly' ? 'weekly' : 'daily';
  const done = log[field];
  return { ...log, [field]: done.includes(key) ? done.filter((k) => k !== key) : [...done, key] };
}

export const isDone = (log: RoutineLog, period: Period, step: RoutineStep): boolean =>
  (period === 'weekly' ? log.weekly : log.daily).includes(stepKey(period, step));

export const periodNow = (now = new Date()): 'morning' | 'night' => (now.getHours() >= 4 && now.getHours() < 15 ? 'morning' : 'night');

/** The first step not yet done in the current part of the day. */
export function nextStep(routine: Routine, log: RoutineLog, now = new Date()): { period: Period; step: RoutineStep } | null {
  const period = periodNow(now);
  const step = routine[period].find((s) => !isDone(log, period, s));
  return step ? { period, step } : null;
}

const listeners = new Set<() => void>();
const storageKey = (userId: number) => `routine.log.${userId}`;

export function useRoutineLog(userId: number) {
  const [log, setLog] = useState<RoutineLog>(() => currentLog(null, new Date()));

  useEffect(() => {
    let active = true;
    const load = async () => {
      const raw = await AsyncStorage.getItem(storageKey(userId)).catch(() => null);
      if (active) setLog(currentLog(raw ? (JSON.parse(raw) as RoutineLog) : null, new Date()));
    };
    void load();
    listeners.add(load);
    // Opening the app the next morning must show a fresh list
    const subscription = AppState.addEventListener('change', (s) => s === 'active' && void load());
    return () => {
      active = false;
      listeners.delete(load);
      subscription.remove();
    };
  }, [userId]);

  const toggle = useCallback(
    (period: Period, step: RoutineStep) => {
      const next = toggled(currentLog(log, new Date()), period, stepKey(period, step));
      setLog(next);
      void AsyncStorage.setItem(storageKey(userId), JSON.stringify(next)).then(() => listeners.forEach((l) => l()));
    },
    [log, userId]
  );

  return { log, toggle };
}
