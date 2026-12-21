import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { allowReminders, DEFAULT_REMINDERS, loadReminders, saveReminder, type Reminder, type ReminderId, type Reminders } from '@/data/reminders';
import { Button } from '@/ui/Button';
import { Group, Row, SwitchRow } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Note } from '@/ui/States';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';

const at = ({ hour, minute }: Reminder): Date => {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
};
const timeLabel = (reminder: Reminder) => at(reminder).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export default function RemindersScreen() {
  const toast = useToast();
  const [all, setAll] = useState<Reminders>(DEFAULT_REMINDERS);
  const [picking, setPicking] = useState<ReminderId | null>(null);
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    void loadReminders().then(setAll);
  }, []);

  const change = async (id: ReminderId, next: Reminder) => {
    if (next.on && !(await allowReminders())) {
      setRefused(true);
      return;
    }
    setRefused(false);
    try {
      setAll(await saveReminder(all, id, next));
    } catch {
      toast('The reminder could not be saved. Please try again.', 'danger');
    }
  };

  return (
    <Screen header={{ title: 'Reminders' }}>
      <Text tone="textSoft">Get a daily notification when it is time for your routine.</Text>
      {refused ? (
        <>
          <Note tone="warn" title="Notifications are off">
            Allow notifications for Dr.Derma in your phone settings, then switch the reminder on again.
          </Note>
          <Button kind="secondary" icon="settings" title="Open settings" onPress={() => void Linking.openSettings()} />
        </>
      ) : null}
      {(['morning', 'night'] as const).map((id) => (
        <Group key={id}>
          <SwitchRow icon={id === 'morning' ? 'sun' : 'moon'} title={id === 'morning' ? 'Morning routine' : 'Night routine'} value={all[id].on} onChange={(on) => void change(id, { ...all[id], on })} />
          {all[id].on ? <Row icon="clock" title="Time" value={timeLabel(all[id])} onPress={() => setPicking(id)} /> : null}
        </Group>
      ))}
      <Text variant="caption" tone="textFaint">
        To save battery, your phone may show a reminder later than the time you set.
      </Text>
      {picking ? (
        <DateTimePicker
          mode="time"
          value={at(all[picking])}
          onValueChange={(_, date) => {
            const id = picking;
            setPicking(null);
            void change(id, { on: true, hour: date.getHours(), minute: date.getMinutes() });
          }}
          onDismiss={() => setPicking(null)}
        />
      ) : null}
    </Screen>
  );
}
