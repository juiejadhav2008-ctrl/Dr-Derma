import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

export type ReminderId = 'morning' | 'night';
export interface Reminder {
  on: boolean;
  hour: number;
  minute: number;
}
export type Reminders = Record<ReminderId, Reminder>;

const KEY = 'reminders';
const CHANNEL = 'routine';
export const DEFAULT_REMINDERS: Reminders = {
  morning: { on: false, hour: 8, minute: 0 },
  night: { on: false, hour: 21, minute: 0 },
};

const TEXT: Record<ReminderId, { title: string; body: string }> = {
  morning: { title: 'Morning routine', body: 'Your morning skincare steps are ready.' },
  night: { title: 'Night routine', body: 'Time for your night skincare steps.' },
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function loadReminders(): Promise<Reminders> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  return raw ? { ...DEFAULT_REMINDERS, ...(JSON.parse(raw) as Partial<Reminders>) } : DEFAULT_REMINDERS;
}

/** Android 13 and newer asks the user. The question only appears once a channel exists. */
export async function allowReminders(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Routine reminders',
    // eslint-disable-next-line import/namespace -- it exists, the rule cannot follow the package's re-export
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function saveReminder(all: Reminders, id: ReminderId, reminder: Reminder): Promise<Reminders> {
  const next = { ...all, [id]: reminder };
  await Notifications.cancelScheduledNotificationAsync(`routine-${id}`).catch(() => {});
  if (reminder.on) {
    await Notifications.scheduleNotificationAsync({
      identifier: `routine-${id}`,
      content: { ...TEXT[id], data: { url: '/routine' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: reminder.hour,
        minute: reminder.minute,
        channelId: CHANNEL,
      },
    });
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function cancelReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(KEY);
}
