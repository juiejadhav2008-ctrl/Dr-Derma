import { useRouter } from '@/ui/nav';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { api } from '@/data/api';
import { messageOf } from '@/data/errors';
import { useAuthConfig } from '@/data/queries';
import { useSession } from '@/data/session';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { SlowNote } from '@/ui/SlowNote';
import { Note } from '@/ui/States';
import { Text } from '@/ui/Text';
import { space } from '@/ui/tokens';

export default function SignIn() {
  const router = useRouter();
  const { signIn, expired } = useSession();
  const { data: config } = useAuthConfig();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const passwordInput = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (busy) return;
    if (!name.trim() || !password) {
      setProblem('Enter your username or email, and your password.');
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await signIn(await api.login(name.trim(), password));
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  };

  return (
    <Screen header={{ onBack: () => (router.canGoBack() ? router.back() : router.replace('/welcome')) }} footer={
        <>
          {busy ? <SlowNote /> : null}
          <Button title="Sign in" busy={busy} onPress={() => void submit()} />
        </>
      } gap={space.xl}>
      <View style={{ gap: space.sm }}>
        <Text variant="title">Welcome back</Text>
        <Text tone="textSoft">Sign in with the same account you use on the Dr.Derma website.</Text>
      </View>
      {expired && !problem ? <Note title="Please sign in again">For your safety, sign-ins end after 7 days.</Note> : null}
      {problem ? <Note tone="danger">{problem}</Note> : null}
      <Field
        label="Username or email"
        value={name}
        onChangeText={setName}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <Field
        ref={passwordInput}
        label="Password"
        secret
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {config?.password_reset_enabled ? (
        <Button kind="quiet" compact title="Forgot password?" onPress={() => router.push('/forgot-password')} style={{ alignSelf: 'flex-start', marginLeft: -space.lg }} />
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
        <Text variant="label" tone="textSoft">
          New to Dr.Derma?
        </Text>
        <Button kind="quiet" compact title="Create account" onPress={() => router.replace('/sign-up')} />
      </View>
    </Screen>
  );
}
