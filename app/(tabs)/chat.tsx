import { useRouter } from 'expo-router';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Mic,
  Send,
} from 'lucide-react-native';
import React, { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MVBadge, MVButton, MVCard } from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, radius, shadows, spacing } from '@/design/tokens';
import { VerseAvatar } from '@/design/VerseAvatar';
import { apiRequest, ApiError } from '@/lib/apiClient';
import {
  type ChatToolResultEvent,
  extractPendingConfirmation,
  type PendingConfirmationView,
  streamChatRequest,
} from '@/lib/chatStream';

interface ThreadMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  toolResults?: ChatToolResultEvent[];
  pendingConfirmations?: Array<PendingConfirmationView & { state: 'pending' | 'confirmed' | 'cancelled' }>;
  manualFallback?: boolean;
  streaming?: boolean;
}

const QUICK_CHIPS = [
  'How much did I spend today?',
  'Summarize my day',
  'Upcoming tasks & renewals',
  'What is my total debt?',
];

function formatCleanError(raw?: string): string {
  if (!raw) return 'Could not complete this action.';
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Array<{ path?: string[]; message?: string }>;
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.message) {
        return parsed
          .map((i) => `${Array.isArray(i.path) && i.path.length > 0 ? i.path.join('.') : 'field'}: ${i.message}`)
          .join('; ');
      }
    } catch {
      // fall through
    }
  }
  return trimmed.length > 180 ? `${trimmed.slice(0, 177)}...` : trimmed;
}

export default function VerseAiChatScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [externalAi, setExternalAi] = useState(true);
  const [providerBadge, setProviderBadge] = useState('Groq Free');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const scrollToEnd = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? draft).trim();
    if (!text || sending) return;

    setDraft('');
    setSending(true);

    const userMsg: ThreadMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholder: ThreadMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      toolResults: [],
      pendingConfirmations: [],
      streaming: true,
    };

    const historyForApi = [...messages, userMsg].slice(-6).map((m) => ({
      role: m.role,
      content: m.text || '...',
    }));

    setMessages((prev) => [...prev, userMsg, placeholder]);
    scrollToEnd();

    try {
      await streamChatRequest(historyForApi, {
        onMeta: (meta) => {
          setExternalAi(meta.externalService);
          setProviderBadge(
            meta.providerName === 'local-ollama' ? 'Local Ollama' : 'Groq Free'
          );
          if (meta.manualFallback) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, manualFallback: true } : m))
            );
          }
        },
        onToolResult: (tr) => {
          const confirm = extractPendingConfirmation(tr);
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== assistantId) return m;
              return {
                ...m,
                toolResults: [...(m.toolResults ?? []), tr],
                pendingConfirmations: confirm
                  ? [...(m.pendingConfirmations ?? []), { ...confirm, state: 'pending' }]
                  : m.pendingConfirmations,
              };
            })
          );
          scrollToEnd();
        },
        onDelta: (chunk) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + chunk } : m))
          );
          scrollToEnd();
        },
        onDone: (payload) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    text: payload.reply || m.text,
                    streaming: false,
                  }
                : m
            )
          );
          scrollToEnd();
        },
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to reach Verse AI.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text: msg,
                manualFallback: true,
                streaming: false,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleConfirmPending = async (msgId: string, actionId: string, decision: 'confirm' | 'cancel') => {
    setActionBusyId(actionId);
    try {
      await apiRequest(`/api/safety/pending/${actionId}/${decision}`, { method: 'POST' });
      setMessages((prev) =>
        prev.map((m) =>
          m.id !== msgId
            ? m
            : {
                ...m,
                pendingConfirmations: m.pendingConfirmations?.map((p) =>
                  p.pendingActionId === actionId
                    ? { ...p, state: decision === 'confirm' ? 'confirmed' : 'cancelled' }
                    : p
                ),
              }
        )
      );
    } catch (err) {
      Alert.alert('Action failed', err instanceof ApiError ? err.message : 'Try again in Settings.');
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      {/* Header — matches Figma 03-chat.png */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.bgSurface, borderBottomColor: colors.borderDefault },
        ]}
      >
        <View style={styles.headerLeft}>
          <View
            style={[
              styles.avatarWrap,
              { backgroundColor: colors.bgAiSoft, borderColor: colors.bgAiBorder },
            ]}
          >
            <VerseAvatar size={30} />
          </View>
          <View>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Verse AI</Text>
            <Text style={[styles.headerSub, { color: colors.statusSuccess }]}>
              Connected · 41 tools
            </Text>
          </View>
        </View>
        <MVBadge label={providerBadge} tone="ai" />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex1}
        keyboardVerticalOffset={10}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.thread}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* External AI privacy banner (hidden for local Ollama) */}
          {externalAi ? (
            <MVCard tone="warning" elevated={false} style={styles.privacyBanner}>
              <Info size={15} color={colors.statusWarning} />
              <Text style={[styles.privacyText, { color: colors.statusWarningInk }]}>
                External AI active · minimal context sent only
              </Text>
            </MVCard>
          ) : null}

          {messages.length === 0 ? (
            <MVCard elevated={false} style={styles.welcomeCard}>
              <VerseAvatar size={56} />
              <Text style={[styles.welcomeTitle, { color: colors.textPrimary }]}>
                Ask Verse AI anything
              </Text>
              <Text style={[styles.welcomeCopy, { color: colors.textSecondary }]}>
                Log an expense, write a diary note, check upcoming bills, or review renewals—all
                grounded in your real database.
              </Text>
            </MVCard>
          ) : (
            messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <View key={msg.id} style={styles.userRow}>
                    <View
                      style={[
                        styles.userBubble,
                        { backgroundColor: colors.brandPrimary },
                      ]}
                    >
                      <Text style={styles.userText}>{msg.text}</Text>
                    </View>
                  </View>
                );
              }

              return (
                <View key={msg.id} style={styles.aiGroup}>
                  {/* Tool Result Badges */}
                  {msg.toolResults?.map((tr, idx) => {
                    const obj =
                      tr.ok && tr.result && typeof tr.result === 'object'
                        ? (tr.result as Record<string, unknown>)
                        : null;
                    const detailLine = obj
                      ? typeof obj.formattedTotalExpense === 'string'
                        ? `Total: ${obj.formattedTotalExpense} (${String(obj.expenseCount ?? 0)} expenses)`
                        : typeof obj.formattedAmount === 'string'
                          ? `Amount: ${obj.formattedAmount}`
                          : null
                      : null;
                    return (
                      <MVCard
                        key={`${msg.id}-tr-${idx}`}
                        tone={tr.ok ? 'success' : 'danger'}
                        elevated={false}
                        style={styles.toolBadgeCard}
                      >
                        {tr.ok ? (
                          <CheckCircle2 size={15} color={colors.statusSuccess} />
                        ) : (
                          <AlertCircle size={15} color={colors.statusDanger} />
                        )}
                        <View style={styles.flex1}>
                          <Text
                            style={[
                              styles.toolBadgeText,
                              {
                                color: tr.ok ? colors.statusSuccess : colors.statusDangerInk,
                              },
                            ]}
                          >
                            {tr.ok
                              ? `Done · ${tr.name}`
                              : `Failed · ${tr.name}${tr.error ? ` — ${formatCleanError(tr.error)}` : ''}`}
                          </Text>
                          {detailLine ? (
                            <Text style={[styles.toolDetailText, { color: colors.textSecondary }]}>
                              {detailLine}
                            </Text>
                          ) : null}
                        </View>
                      </MVCard>
                    );
                  })}

                  {/* Inline Safety Confirmation Cards */}
                  {msg.pendingConfirmations?.map((pc) => (
                    <MVCard
                      key={pc.pendingActionId}
                      tone="warning"
                      style={styles.confirmCard}
                    >
                      <View style={styles.confirmHead}>
                        <View style={styles.confirmTitleRow}>
                          <AlertCircle size={16} color={colors.statusWarning} />
                          <Text style={[styles.confirmTitle, { color: colors.statusWarningInk }]}>
                            Confirmation Required
                          </Text>
                        </View>
                        <MVBadge
                          label={
                            pc.state === 'pending'
                              ? 'Awaiting'
                              : pc.state === 'confirmed'
                                ? 'Confirmed'
                                : 'Cancelled'
                          }
                          tone={
                            pc.state === 'confirmed'
                              ? 'success'
                              : pc.state === 'cancelled'
                                ? 'neutral'
                                : 'warning'
                          }
                        />
                      </View>
                      <Text style={[styles.confirmBody, { color: colors.statusWarningInk }]}>
                        {pc.summary}
                      </Text>
                      {pc.state === 'pending' ? (
                        <View style={styles.confirmBtns}>
                          <MVButton
                            label="Cancel"
                            variant="outline"
                            compact
                            disabled={actionBusyId !== null}
                            onPress={() => handleConfirmPending(msg.id, pc.pendingActionId, 'cancel')}
                            style={styles.flex1}
                          />
                          <MVButton
                            label="Confirm"
                            variant="danger"
                            compact
                            loading={actionBusyId === pc.pendingActionId}
                            disabled={actionBusyId !== null}
                            onPress={() => handleConfirmPending(msg.id, pc.pendingActionId, 'confirm')}
                            style={styles.flex1}
                          />
                        </View>
                      ) : null}
                    </MVCard>
                  ))}

                  {/* Assistant Text Bubble */}
                  {msg.text || msg.streaming ? (
                    <MVCard style={styles.aiBubble}>
                      {msg.streaming && !msg.text ? (
                        <ActivityIndicator size="small" color={colors.brandPrimary} />
                      ) : (
                        <Text style={[styles.aiText, { color: colors.textPrimary }]}>
                          {msg.text}
                        </Text>
                      )}
                    </MVCard>
                  ) : null}

                  {/* Manual Fallback Links on 429 / budget limit */}
                  {msg.manualFallback ? (
                    <MVCard tone="warning" elevated={false} style={styles.fallbackCard}>
                      <Text style={[styles.fallbackTitle, { color: colors.statusWarningInk }]}>
                        Use manual screens while AI cools down:
                      </Text>
                      <View style={styles.fallbackBtns}>
                        <MVButton label="Finance" variant="outline" compact onPress={() => router.push('/(tabs)/finance')} style={styles.flex1} />
                        <MVButton label="Diary" variant="outline" compact onPress={() => router.push('/(tabs)/diary')} style={styles.flex1} />
                        <MVButton label="Tasks" variant="outline" compact onPress={() => router.push('/tasks')} style={styles.flex1} />
                      </View>
                    </MVCard>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Chips + Composer Footer */}
        <View style={[styles.footer, { backgroundColor: colors.bgCanvas }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {QUICK_CHIPS.map((chip) => (
              <Pressable
                key={chip}
                disabled={sending}
                onPress={() => handleSend(chip)}
                style={[
                  styles.chip,
                  { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
                ]}
              >
                <Text style={[styles.chipText, { color: colors.textSecondary }]}>{chip}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <View
            style={[
              styles.composer,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong },
              shadows.card,
            ]}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Message Verse AI..."
              placeholderTextColor={colors.textTertiary}
              returnKeyType="send"
              onSubmitEditing={() => handleSend()}
              editable={!sending}
              style={[styles.input, { color: colors.textPrimary }]}
            />
            <Pressable
              accessibilityLabel="Voice input coming soon"
              onPress={() =>
                Alert.alert('Voice Coming Soon', 'Groq Whisper voice entry is planned for a future update.')
              }
              style={[styles.micBtn, { backgroundColor: colors.bgSubtle }]}
            >
              <Mic size={16} color={colors.textTertiary} />
            </Pressable>
            <Pressable
              disabled={sending || !draft.trim()}
              onPress={() => handleSend()}
              accessibilityLabel="Send message"
              style={[
                styles.sendBtn,
                {
                  backgroundColor: draft.trim() && !sending ? colors.brandPrimary : colors.borderStrong,
                },
              ]}
            >
              <Send size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: fonts.displayBold, fontSize: 16.5 },
  headerSub: { fontFamily: fonts.bodyMedium, fontSize: 11.5 },
  thread: { padding: spacing.lg, gap: 12, flexGrow: 1 },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  privacyText: { fontFamily: fonts.bodyMedium, fontSize: 11.5, flex: 1 },
  welcomeCard: {
    alignItems: 'center',
    gap: 9,
    paddingVertical: 28,
    marginTop: 24,
  },
  welcomeTitle: { fontFamily: fonts.displayBold, fontSize: 18 },
  welcomeCopy: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  userRow: { alignItems: 'flex-end' },
  userBubble: {
    maxWidth: '82%',
    borderRadius: 16,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userText: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: '#FFFFFF' },
  aiGroup: { gap: 8, alignItems: 'flex-start' },
  aiBubble: { maxWidth: '92%', paddingHorizontal: 14, paddingVertical: 12 },
  aiText: { fontFamily: fonts.bodyRegular, fontSize: 13.5, lineHeight: 20 },
  toolBadgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    maxWidth: '94%',
  },
  toolBadgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11.5 },
  toolDetailText: { fontFamily: fonts.bodyMedium, fontSize: 11.5, marginTop: 1 },
  confirmCard: { width: '100%', gap: 9, padding: 14 },
  confirmHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  confirmTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  confirmTitle: { fontFamily: fonts.displayBold, fontSize: 14 },
  confirmBody: { fontFamily: fonts.bodyRegular, fontSize: 12.5, lineHeight: 18 },
  confirmBtns: { flexDirection: 'row', gap: 8 },
  fallbackCard: { width: '100%', gap: 8, padding: 12 },
  fallbackTitle: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
  fallbackBtns: { flexDirection: 'row', gap: 7 },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: 12, paddingTop: 6, gap: 8 },
  chipsRow: { gap: 7 },
  chip: { borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 12 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 7,
    paddingVertical: 7,
  },
  input: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 14, paddingVertical: 4 },
  micBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  sendBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
