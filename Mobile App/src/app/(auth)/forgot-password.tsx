import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/data/api';
import { messageOf } from '@/data/errors';
import { emailProblem, passwordProblem } from '@/data/validate';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { Note } from '@/ui/States';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { space } from '@/ui/tokens';

export default function ForgotPassword() {
  const router = useRouter();
  const toast = useToast();
  const [sent, setSent] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () => {
    const wrong = emailProblem(email);
    if (wrong) return setProblem(wrong);
    void run(async () => setSent((await api.forgotPassword(email.trim())).message));
  };
  const save = () => {
    const wrong = code.trim() ? passwordProblem(password) : 'Enter the code from your email.';
    if (wrong) return setProblem(wrong);
    void run(async () => {
      await api.resetPassword(code.trim(), password);
      toast('Password changed. You can sign in now.');
      router.dismissTo('/sign-in');
    });
  };

  return (
    <Screen header={{}} gap={space.xl} footer={<Button title={sent ? 'Save new password' : 'Send code'} busy={busy} onPress={sent ? save : sendCode} />}>
      <View style={{ gap: space.sm }}>
        <Text variant="title">{sent ? 'Check your email' : 'Reset your password'}</Text>
        <Text tone="textSoft">{sent ?? 'We will email you a code. It works for 30 minutes.'}</Text>
      </View>
      {problem ? <Note tone="danger">{problem}</Note> : null}
      {sent ? (
        <>
          <Field label="Code" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} autoComplete="one-time-code" />
          <Field label="New password" secret value={password} onChangeText={setPassword} help="At least 6 characters." autoCapitalize="none" autoComplete="new-password" />
          <Button kind="quiet" compact title="Send another code" disabled={busy} onPress={sendCode} />
        </>
      ) : (
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" onSubmitEditing={sendCode} />
      )}
    </Screen>
  );
}
