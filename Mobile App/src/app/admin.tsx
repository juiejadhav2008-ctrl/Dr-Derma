import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/data/api';
import { friendlyDate } from '@/data/format';
import { Field } from '@/ui/Field';
import { Icon } from '@/ui/Icon';
import { Group, Row } from '@/ui/List';
import { Header } from '@/ui/Screen';
import { Segments } from '@/ui/Segments';
import { LoadError, Loading, Message, OfflineNote, Skeleton } from '@/ui/States';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { GUTTER, radius, space } from '@/ui/tokens';

type Tab = 'totals' | 'users' | 'feedback';

export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>('totals');
  const [search, setSearch] = useState('');
  const totals = useQuery({ queryKey: ['admin', 'totals'], queryFn: api.adminTotals });
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: api.adminUsers, enabled: tab === 'users' });
  const feedback = useQuery({ queryKey: ['admin', 'feedback'], queryFn: api.adminFeedback, enabled: tab === 'feedback' });
  const query = { totals, users, feedback }[tab];

  const needle = search.trim().toLowerCase();
  const people = (users.data ?? []).filter((u) => !needle || [u.username, u.email, u.patient_id].some((v) => v.toLowerCase().includes(needle)));
  const rows: { key: string; title: string; note: string; stars?: number }[] =
    tab === 'users'
      ? people.map((u) => ({ key: `u${u.id}`, title: u.username, note: `${u.patient_id} · ${u.email}\nAge ${u.age ?? '–'} · ${u.skin_type ?? 'No'} skin · Joined ${friendlyDate(u.created_at)}` }))
      : tab === 'feedback'
        ? (feedback.data ?? []).map((f) => ({ key: `f${f.id}`, title: f.username ?? 'Deleted user', note: `${f.message}\n${friendlyDate(f.created_at)}`, stars: f.rating }))
        : [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Header title="Admin" />
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: space.sm, paddingBottom: insets.bottom + space.xxl, gap: space.md }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} colors={[colors.action]} progressBackgroundColor={colors.surface} />}
        ListHeaderComponent={
          <View style={{ gap: space.lg }}>
            <OfflineNote />
            <Segments
              value={tab}
              onChange={setTab}
              options={[
                { value: 'totals', label: 'Totals' },
                { value: 'users', label: 'Users' },
                { value: 'feedback', label: 'Feedback' },
              ]}
            />
            {tab === 'users' && users.data ? <Field label="Search" placeholder="Name, email or Patient ID" value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} /> : null}
            {query.isPending && query.fetchStatus !== 'paused' ? (
              <Loading label="Loading">
                <Skeleton height={76} round={radius.md} />
                <Skeleton height={76} round={radius.md} />
                <Skeleton height={76} round={radius.md} />
              </Loading>
            ) : !query.data ? (
              <LoadError error={query.error} onRetry={() => void query.refetch()} />
            ) : null}
            {tab === 'totals' && totals.data ? (
              <Group>
                <Row title="Users" value={String(totals.data.total_users)} />
                <Row title="Scans" value={String(totals.data.total_scans)} />
                <Row title="Average skin score" value={String(totals.data.avg_skin_score)} />
                <Row title="Average hair score" value={String(totals.data.avg_hair_score)} />
                <Row title="Analysis engine" value={totals.data.model_engine} note={totals.data.model_accuracy ? `Accuracy ${totals.data.model_accuracy}%` : 'Accuracy not tested'} />
              </Group>
            ) : null}
            {tab !== 'totals' && query.data && rows.length === 0 ? <Message icon={tab === 'users' ? 'users' : 'feedback'} title={tab === 'users' ? 'No matching users' : 'No feedback yet'} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <View accessible style={{ backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: space.lg, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Text variant="subheading" style={{ flex: 1 }}>
                {item.title}
              </Text>
              {item.stars ? (
                <>
                  <Icon name="star" size={16} filled color={colors.warn} />
                  <Text variant="label">{item.stars} of 5</Text>
                </>
              ) : null}
            </View>
            <Text variant="label" tone="textSoft" style={{ fontWeight: '400' }}>
              {item.note}
            </Text>
          </View>
        )}
      />
    </View>
  );
}
