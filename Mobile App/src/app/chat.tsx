import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, FlatList, ScrollView, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/data/api';
import { messageOf } from '@/data/errors';
import { useOnline } from '@/data/queries';
import { parseReply } from '@/data/rich-text';
import { Button, IconButton } from '@/ui/Button';
import { Icon, type IconName } from '@/ui/Icon';
import { Header, Screen } from '@/ui/Screen';
import { Tap, tick } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { GUTTER, motion, radius, space } from '@/ui/tokens';

const AGREED = 'chat.agreed';
const MAX_LENGTH = 2000;
const IDEAS = ['Explain my latest scores', 'How do I clear acne?', 'What fades dark spots?', 'What helps with dandruff?'];

interface Entry {
  id: number;
  from: 'me' | 'assistant' | 'problem';
  text: string;
  note?: string;
}

export default function ChatScreen() {
  const [agreed, setAgreed] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(AGREED).then((value) => setAgreed(value === 'yes'), () => setAgreed(false));
  }, []);

  if (agreed === null) return null;
  return agreed ? (
    <Conversation />
  ) : (
    <BeforeYouAsk
      onAgree={() => {
        void AsyncStorage.setItem(AGREED, 'yes');
        setAgreed(true);
      }}
    />
  );
}

function BeforeYouAsk({ onAgree }: { onAgree: () => void }) {
  const { colors } = useTheme();
  const points: { icon: IconName; text: string }[] = [
    { icon: 'send', text: 'Your question goes to an outside AI service (Groq), and to a search service (DuckDuckGo) for background.' },
    { icon: 'sliders', text: 'The AI service also gets your age, gender, skin and hair type, and latest scores, so the answer fits you.' },
    { icon: 'lock', text: 'Your name, email and photos are not sent. Leave them out of your questions too.' },
    { icon: 'alert', text: 'Answers can be wrong. They do not replace a doctor.' },
  ];
  return (
    <Screen header={{ close: true }} footer={<Button title="I understand, continue" onPress={onAgree} />}>
      <Text variant="title">Before you ask</Text>
      <View style={{ gap: space.xl }}>
        {points.map((point) => (
          <View key={point.icon} style={{ flexDirection: 'row', gap: space.lg }}>
            <View style={{ paddingTop: 1 }}>
              <Icon name={point.icon} size={22} color={colors.action} />
            </View>
            <Text tone="textSoft" style={{ flex: 1 }}>
              {point.text}
            </Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function Conversation() {
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const { colors } = useTheme();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const request = useRef<AbortController | null>(null);
  const nextId = useRef(1);
  const list = useRef<ComponentRef<typeof FlatList<Entry>>>(null);

  useEffect(() => () => request.current?.abort(), []);

  const add = (entry: Omit<Entry, 'id'>) => setEntries((list) => [{ ...entry, id: nextId.current++ }, ...list]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || waiting) return;
    tick();
    setDraft('');
    add({ from: 'me', text: question });
    // Bring the new question into view, even after reading back through older answers
    list.current?.scrollToOffset({ offset: 0, animated: true });
    setWaiting(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      const { reply, source } = await api.chat(question, undefined, controller.signal);
      add({ from: 'assistant', text: reply, note: source.startsWith('groq') ? undefined : 'Built-in answer' });
    } catch (error) {
      if (controller.signal.aborted) return;
      add({ from: 'problem', text: messageOf(error) });
      setDraft(question);
    } finally {
      setWaiting(false);
    }
  };

  // Long answers are read from their first line, so the question moves to the top of the screen
  const answered = entries[0]?.from === 'assistant' ? entries[0].id : 0;
  useEffect(() => {
    if (!answered) return;
    const timer = setTimeout(() => list.current?.scrollToIndex({ index: 1, viewPosition: 1, viewOffset: -space.lg, animated: true }), 120);
    return () => clearTimeout(timer);
  }, [answered]);

  const empty = entries.length === 0;
  const canSend = draft.trim().length > 0 && !waiting && online;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Header title="Ask Dr.Derma" close line={!empty} />
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={{ flex: 1 }}>
        {empty ? (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: GUTTER, paddingVertical: space.lg, gap: space.lg }}>
            <View style={{ gap: space.sm }}>
              <Text variant="title">What would you like to know?</Text>
              <Text tone="textSoft">Each question is answered on its own, so include the details that matter.</Text>
            </View>
            <View style={{ gap: space.sm }}>
              {IDEAS.map((idea) => (
                <Tap key={idea} squeeze disabled={!online} onPress={() => void send(idea)} accessibilityLabel={idea} style={{ alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.sunken, paddingHorizontal: space.lg }}>
                  <Text variant="label">{idea}</Text>
                </Tap>
              ))}
            </View>
          </ScrollView>
        ) : (
          <FlatList
            ref={list}
            inverted
            onScrollToIndexFailed={() => {}}
            data={entries}
            keyExtractor={(entry) => String(entry.id)}
            renderItem={({ item }) => <Bubble entry={item} />}
            ListHeaderComponent={waiting ? <Thinking /> : undefined}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: GUTTER, paddingVertical: space.lg, gap: space.lg }}
            style={{ flex: 1 }}
          />
        )}

        <View style={{ paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: insets.bottom + space.sm, gap: space.sm }}>
          {online ? null : (
            <Text variant="label" tone="textSoft" center>
              You are offline. Connect to the internet to ask.
            </Text>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', backgroundColor: colors.surface, borderRadius: 28, borderWidth: 1.5, borderColor: colors.line, paddingLeft: space.lg, paddingRight: 4, paddingVertical: 4 }}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask a question"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Your question"
              cursorColor={colors.action}
              multiline
              maxLength={MAX_LENGTH}
              maxFontSizeMultiplier={1.6}
              style={{ flex: 1, minHeight: 48, maxHeight: 132, paddingVertical: 12, fontFamily: 'Outfit', fontSize: 16, color: colors.text }}
            />
            <IconButton icon="send" label="Send" disabled={!canSend} color={colors.onAction} background={colors.action} onPress={() => void send(draft)} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Bubble({ entry }: { entry: Entry }) {
  const { colors } = useTheme();
  if (entry.from === 'me') {
    return (
      <Animated.View entering={FadeIn.duration(motion.base).reduceMotion(ReduceMotion.System)} style={{ alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: colors.action, borderRadius: radius.lg, borderBottomRightRadius: 6, paddingHorizontal: space.lg, paddingVertical: space.md }}>
        <Text selectable style={{ color: colors.onAction }}>
          {entry.text}
        </Text>
      </Animated.View>
    );
  }
  if (entry.from === 'problem') {
    return (
      <View accessibilityLiveRegion="assertive" style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', paddingRight: space.xl }}>
        <Icon name="alert" size={18} color={colors.danger} />
        <Text variant="label" tone="danger" style={{ flex: 1 }}>
          {entry.text} Your question is back in the box below.
        </Text>
      </View>
    );
  }
  return (
    <Animated.View entering={FadeIn.duration(motion.base).reduceMotion(ReduceMotion.System)} accessibilityLiveRegion="polite" style={{ gap: space.sm, paddingRight: space.md }}>
      {parseReply(entry.text).map((line, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: space.md, paddingLeft: line.depth * space.xl }}>
          {line.kind === 'bullet' ? <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 10, marginLeft: 4, backgroundColor: colors.textFaint }} /> : null}
          <Text selectable variant={line.kind === 'heading' ? 'subheading' : 'body'} style={{ flex: 1 }}>
            {line.pieces.map((piece, i) => (
              <Text key={i} variant={line.kind === 'heading' ? 'subheading' : 'body'} strong={piece.bold} style={piece.italic ? { fontStyle: 'italic' } : undefined}>
                {piece.text}
              </Text>
            ))}
          </Text>
        </View>
      ))}
      {entry.note ? (
        <Text variant="caption" tone="textFaint">
          {entry.note}
        </Text>
      ) : null}
    </Animated.View>
  );
}

function Thinking() {
  const { colors } = useTheme();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 9000);
    return () => clearTimeout(id);
  }, []);
  return (
    <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.lg }}>
      <ActivityIndicator color={colors.action} />
      <Text variant="label" tone="textSoft">
        {slow ? 'Still writing your answer' : 'Writing an answer'}
      </Text>
    </View>
  );
}
