import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from '@/ui/nav';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession, useUser } from '@/data/session';
import { IconButton } from '@/ui/Button';
import { Group, Row } from '@/ui/List';
import { Screen, Section } from '@/ui/Screen';
import { Segments } from '@/ui/Segments';
import { ConfirmSheet } from '@/ui/Sheet';
import { tick } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useToast } from '@/ui/Toast';
import { radius, space } from '@/ui/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const user = useUser();
  const { signOut } = useSession();
  const { colors, choice, setChoice } = useTheme();
  const [leaving, setLeaving] = useState(false);

  return (
    <Screen tab title="Profile">
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.skinTint, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="title" tone="skin" maxFontSizeMultiplier={1}>
              {user.username.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="heading" numberOfLines={1}>
              {user.username}
            </Text>
            <Text variant="label" tone="textFaint" numberOfLines={1} style={{ fontWeight: '400' }}>
              {user.email}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.sunken, borderRadius: radius.md, paddingLeft: space.lg, paddingRight: space.xs, minHeight: 56 }}>
          <View style={{ flex: 1 }}>
            <Text variant="caption" tone="textFaint">
              Patient ID
            </Text>
            <Text variant="label" selectable>
              {user.patient_id}
            </Text>
          </View>
          <IconButton
            icon="copy"
            label="Copy Patient ID"
            size={20}
            onPress={() => {
              tick();
              void Clipboard.setStringAsync(user.patient_id);
              toast('Patient ID copied.');
            }}
          />
        </View>
      </View>

      <Section title="About you">
        <Group>
          <Row title="Age" value={user.age ? String(user.age) : 'Not set'} onPress={() => router.push('/edit-profile')} />
          <Row title="Skin type" value={user.skin_type ?? 'Not set'} onPress={() => router.push('/edit-profile')} />
          <Row title="Hair type" value={user.hair_type ?? 'Not set'} onPress={() => router.push('/edit-profile')} />
          <Row title="Gender" value={user.gender ?? 'Not specified'} onPress={() => router.push('/edit-profile')} />
          <Row title="Medical history" value={user.medical_history ? 'Added' : 'Not added'} onPress={() => router.push('/edit-profile')} />
        </Group>
      </Section>

      <Section title="App">
        <Segments
          value={choice}
          onChange={setChoice}
          options={[
            { value: 'system', label: 'Auto', icon: 'theme' },
            { value: 'light', label: 'Light', icon: 'sun' },
            { value: 'dark', label: 'Dark', icon: 'moon' },
          ]}
        />
        <Group inset={space.lg + 33}>
          <Row icon="bell" title="Routine reminders" onPress={() => router.push('/reminders')} />
          <Row icon="feedback" title="Send feedback" onPress={() => router.push('/feedback')} />
          {user.is_admin ? <Row icon="users" title="Admin" onPress={() => router.push('/admin')} /> : null}
        </Group>
      </Section>

      <Section title="Your data">
        <Group inset={space.lg + 33}>
          <Row icon="images" title="Saved scans" note="Export or delete your scans" onPress={() => router.push('/saved-scans')} />
          <Row icon="shield" title="Privacy" note="Where your photos and messages go" onPress={() => router.push('/privacy')} />
          <Row icon="signOut" title="Sign out" onPress={() => setLeaving(true)} right={<View />} />
          <Row icon="trash" title="Delete account" danger onPress={() => router.push('/delete-account')} />
        </Group>
        <Text variant="caption" tone="textFaint" center style={{ paddingTop: space.sm }}>
          Dr.Derma {Constants.expoConfig?.version}
        </Text>
      </Section>

      <ConfirmSheet
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Sign out?"
        body="Saved results, routine reminders and photos are removed from this phone. Everything stays on your account."
        confirm="Sign out"
        onConfirm={() => {
          setLeaving(false);
          void signOut();
        }}
      />
    </Screen>
  );
}
