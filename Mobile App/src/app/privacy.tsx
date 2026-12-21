import { useRouter } from '@/ui/nav';
import { View } from 'react-native';
import { Group, Row } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { space } from '@/ui/tokens';

const PARTS = [
  ['Your scans', 'Photos, scores and care plans are stored on your Dr.Derma account. Only you and the Dr.Derma admins can open your photos. Deleting a scan also deletes its photos.'],
  ['On this phone', 'Your sign-in is kept in Android’s secure storage. Your last results are saved so you can read them offline. Signing out removes both, and phone backups leave them out.'],
  ['The assistant', 'Questions go to an outside AI service (Groq) together with your age, gender, skin and hair type and latest scores. The question also goes to a search service (DuckDuckGo). Your name, email and photos are not sent. The chat is not saved in the app.'],
  ['Permissions', 'The camera is used only while you take scan photos. Notifications are used only for routine reminders you switch on.'],
  ['About the results', 'Scores are estimates from image measurements. They are not a medical diagnosis.'],
] as const;

export default function PrivacyScreen() {
  const router = useRouter();
  return (
    <Screen header={{ title: 'Privacy' }}>
      {PARTS.map(([title, body]) => (
        <View key={title} style={{ gap: space.sm }}>
          <Text variant="subheading">{title}</Text>
          <Text tone="textSoft">{body}</Text>
        </View>
      ))}
      <Group>
        <Row title="Export or delete scans" onPress={() => router.push('/saved-scans')} />
        <Row title="Delete account" danger onPress={() => router.push('/delete-account')} />
      </Group>
    </Screen>
  );
}
