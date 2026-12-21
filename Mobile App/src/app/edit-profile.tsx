import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { api } from '@/data/api';
import { messageOf } from '@/data/errors';
import { queryClient } from '@/data/query-client';
import { useSession, useUser } from '@/data/session';
import { GENDERS, HAIR_TYPES, SKIN_TYPES } from '@/data/validate';
import { Button } from '@/ui/Button';
import { Choice, Field, Stepper } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { Note } from '@/ui/States';
import { useToast } from '@/ui/Toast';

export default function EditProfile() {
  const router = useRouter();
  const toast = useToast();
  const user = useUser();
  const { setUser } = useSession();
  const [age, setAge] = useState(user.age ?? 25);
  const [skin, setSkin] = useState(user.skin_type);
  const [hair, setHair] = useState(user.hair_type);
  const [gender, setGender] = useState(user.gender);
  const [history, setHistory] = useState(user.medical_history ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setProblem(null);
    try {
      setUser(
        await api.updateProfile({
          age,
          skin_type: skin ?? undefined,
          hair_type: hair ?? undefined,
          gender: gender ?? undefined,
          medical_history: history.trim(),
        })
      );
      // The routine depends on age, skin type and hair type
      void queryClient.invalidateQueries({ queryKey: ['routine'] });
      toast('Details saved.');
      router.back();
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  };

  return (
    <Screen header={{ title: 'About you' }} footer={<Button title="Save" busy={busy} onPress={() => void save()} />}>
      {problem ? <Note tone="danger">{problem}</Note> : null}
      <Stepper label="Age" value={age} min={1} max={120} onChange={setAge} />
      <Choice label="Skin type" options={SKIN_TYPES} value={skin as (typeof SKIN_TYPES)[number]} onChange={setSkin} />
      <Choice label="Hair type" options={HAIR_TYPES} value={hair as (typeof HAIR_TYPES)[number]} onChange={setHair} />
      <Choice label="Gender" options={GENDERS} value={gender as (typeof GENDERS)[number]} onChange={setGender} />
      <Field
        label="Medical and allergy history"
        help={`Optional. ${500 - history.length} characters left.`}
        placeholder="For example: eczema, reacts to benzoyl peroxide"
        value={history}
        onChangeText={setHistory}
        maxLength={500}
        multiline
      />
    </Screen>
  );
}
