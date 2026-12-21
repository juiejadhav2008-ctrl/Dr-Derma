import { useEffect, useRef, useState } from 'react';
import { BackHandler, View, type TextInputInstance } from 'react-native';
import { api } from '@/data/api';
import { createAccount } from '@/data/create-account';
import { ApiError, isConnectionProblem, messageOf } from '@/data/errors';
import { useSession } from '@/data/session';
import { emailProblem, GENDERS, HAIR_TYPES, passwordProblem, SKIN_TYPES, usernameProblem } from '@/data/validate';
import { Button } from '@/ui/Button';
import { Choice, Field, Stepper } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { SlowNote } from '@/ui/SlowNote';
import { Note } from '@/ui/States';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

export default function SignUp() {
  const { signIn } = useSession();
  const [step, setStep] = useState<1 | 2>(1);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState(25);
  const [skin, setSkin] = useState<(typeof SKIN_TYPES)[number]>('Normal');
  const [hair, setHair] = useState<(typeof HAIR_TYPES)[number]>('Straight');
  const [gender, setGender] = useState<(typeof GENDERS)[number]>('Not specified');
  const emailInput = useRef<TextInputInstance>(null);
  const passwordInput = useRef<TextInputInstance>(null);
  // The email of a try that ended without an answer, because that account may exist by now
  const noAnswerFor = useRef<string | null>(null);

  const problems = { username: usernameProblem(username), email: emailProblem(email), password: passwordProblem(password) };

  // Android's back goes to the first step, not out of sign-up
  useEffect(() => {
    if (step === 1 && !busy) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // While the account is being created, leaving would hide the answer
      if (!busy) setStep(1);
      return true;
    });
    return () => subscription.remove();
  }, [step, busy]);

  const next = () => {
    setChecked(true);
    setProblem(null);
    if (problems.username || problems.email || problems.password) return;
    void api.wake();
    setStep(2);
  };

  const create = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const address = email.trim().toLowerCase();
      await signIn(
        await createAccount({
          register: () => api.register({ username: username.trim(), email: address, password, age, skin_type: skin, hair_type: hair, gender }),
          login: () => api.login(address, password),
          triedBefore: noAnswerFor.current === address,
        })
      );
    } catch (error) {
      if (isConnectionProblem(error)) noAnswerFor.current = email.trim().toLowerCase();
      setProblem(messageOf(error));
      setBusy(false);
      // A taken username or a refused email is fixed on the first step
      if (error instanceof ApiError && (error.status === 400 || error.status === 422)) setStep(1);
    }
  };

  return (
    <Screen
      key={step}
      header={{ onBack: step === 2 ? () => !busy && setStep(1) : undefined, right: <StepDots step={step} /> }}
      footer={
        step === 1 ? (
          <Button title="Continue" onPress={next} />
        ) : (
          <>
            {busy ? <SlowNote /> : null}
            <Button title="Create account" busy={busy} onPress={() => void create()} />
          </>
        )
      }
      gap={space.xl}
    >
      <View style={{ gap: space.sm }}>
        <Text variant="title">{step === 1 ? 'Create your account' : 'About you'}</Text>
        <Text tone="textSoft">
          {step === 1 ? 'It also works on the Dr.Derma website.' : 'This helps choose your care routine. You can change it later.'}
        </Text>
      </View>
      {problem ? <Note tone="danger">{problem}</Note> : null}

      {step === 1 ? (
        <>
          <Field
            label="Username"
            value={username}
            onChangeText={setUsername}
            error={checked ? problems.username : null}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username-new"
            maxLength={50}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailInput.current?.focus()}
          />
          <Field
            ref={emailInput}
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={checked ? problems.email : null}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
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
            error={checked ? problems.password : null}
            help="At least 6 characters."
            autoCapitalize="none"
            autoComplete="new-password"
            returnKeyType="next"
            onSubmitEditing={next}
          />
        </>
      ) : (
        <>
          <Stepper label="Age" value={age} min={1} max={120} onChange={setAge} />
          <Choice label="Skin type" options={SKIN_TYPES} value={skin} onChange={setSkin} />
          <Choice label="Hair type" options={HAIR_TYPES} value={hair} onChange={setHair} />
          <Choice label="Gender" options={GENDERS} value={gender} onChange={setGender} />
        </>
      )}
    </Screen>
  );
}

function StepDots({ step }: { step: 1 | 2 }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`Step ${step} of 2`} style={{ flexDirection: 'row', gap: 6, paddingRight: space.lg }}>
      {[1, 2].map((dot) => (
        <View key={dot} style={{ width: dot === step ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: dot <= step ? colors.action : colors.line }} />
      ))}
    </View>
  );
}
