import { useRef, useState } from 'react';
import { type TextInputInstance } from 'react-native';
import { api } from '@/data/api';
import { messageOf } from '@/data/errors';
import { useSession, useUser } from '@/data/session';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { Note } from '@/ui/States';
import { warnBuzz } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';

const WORD = 'DELETE';

export default function DeleteAccount() {
  const user = useUser();
  const toast = useToast();
  const { signOut } = useSession();
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const wordInput = useRef<TextInputInstance>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const ready = password.length > 0 && word.trim().toUpperCase() === WORD;

  const remove = async () => {
    setBusy(true);
    setProblem(null);
    warnBuzz();
    try {
      await api.deleteAccount(password, WORD);
      await signOut();
      toast('Your account was deleted.');
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  };

  return (
    <Screen header={{ title: 'Delete account' }} footer={<Button kind="danger" title="Delete my account" disabled={!ready} busy={busy} onPress={() => void remove()} />}>
      <Text tone="textSoft">
        This deletes the account {user.username} ({user.patient_id}) with all its scans, photos, reports and details. It also stops working on the website. This cannot be undone.
      </Text>
      {problem ? <Note tone="danger">{problem}</Note> : null}
      <Field
        label="Your password"
        secret
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => wordInput.current?.focus()}
      />
      <Field
        ref={wordInput}
        label={`Type ${WORD} to confirm`}
        value={word}
        onChangeText={setWord}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="done"
      />
    </Screen>
  );
}
