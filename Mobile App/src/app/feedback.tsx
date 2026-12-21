import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/data/api';
import { messageOf } from '@/data/errors';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { Note } from '@/ui/States';
import { Tap, tick } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useToast } from '@/ui/Toast';
import { space } from '@/ui/tokens';

export default function FeedbackScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await api.sendFeedback(rating, message.trim());
      toast('Thank you. Your feedback was sent.');
      router.back();
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  };

  return (
    <Screen header={{ title: 'Feedback' }} footer={<Button title="Send feedback" busy={busy} disabled={rating === 0 || !message.trim()} onPress={() => void send()} />}>
      <View style={{ gap: space.md }}>
        <Text variant="heading">How is Dr.Derma working for you?</Text>
        <View style={{ flexDirection: 'row', marginLeft: -space.sm }} accessibilityRole="radiogroup">
          {[1, 2, 3, 4, 5].map((star) => (
            <Tap
              key={star}
              squeeze
              accessibilityRole="radio"
              accessibilityState={{ checked: rating === star }}
              accessibilityLabel={`${star} of 5 stars`}
              onPress={() => {
                tick();
                setRating(star);
              }}
              style={{ width: 54, height: 54, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="star" size={34} weight={1.6} filled={star <= rating} color={star <= rating ? colors.warn : colors.textFaint} />
            </Tap>
          ))}
        </View>
      </View>
      {problem ? <Note tone="danger">{problem}</Note> : null}
      <Field label="Your message" placeholder="What works well, and what should be better?" help="The Dr.Derma admins see this with your username." value={message} onChangeText={setMessage} maxLength={2000} multiline />
    </Screen>
  );
}
