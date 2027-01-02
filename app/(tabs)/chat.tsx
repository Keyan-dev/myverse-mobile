import { useRouter } from 'expo-router';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Compass,
  FolderOpen,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet,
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
  durationSec?: number;
}

const QUICK_CHIPS = [
  'How much did I spend today?',
  'Summarize my day',
  'Upcoming tasks & renewals',
  'What is my total debt?',
];

type NavRoute = '/(tabs)/finance' | '/(tabs)/diary' | '/tasks' | '/assets' | '/vault';

const MANUAL_NAV_ITEMS: Array<{
  label: string;
  route: NavRoute;
  Icon: typeof Wallet;
}> = [
  { label: 'Finance', route: '/(tabs)/finance', Icon: Wallet },
  { label: 'Diary', route: '/(tabs)/diary', Icon: BookOpen },
  { label: 'Tasks', route: '/tasks', Icon: CheckSquare },
  { label: 'Assets', route: '/assets', Icon: ShieldCheck },
  { label: 'Vault', route: '/vault', Icon: FolderOpen },
];

const TOOL_LABELS: Record<string, string> = {
  'finance.add_transaction': 'Expense logged',
  'finance.update_transaction': 'Transaction updated',
  'finance.daily_summary': 'Daily spending',
  'finance.get_summary': 'Monthly summary',
  'finance.list_transactions': 'Transactions checked',
  'finance.list_debts': 'Debts checked',
  'finance.add_debt': 'Debt added',
  'finance.record_debt_payment': 'Debt payment saved',
  'finance.list_recurring': 'Recurring rules',
  'finance.add_recurring': 'Recurring rule added',
  'journal.add_entry': 'Diary entry saved',
  'journal.update_entry': 'Diary entry updated',
  'journal.list_entries': 'Diary entries checked',
  'journal.get_day': 'Day view loaded',
  'journal.generate_daily_summary': 'Daily summary ready',
  'journal.list_summaries': 'Summaries loaded',
  'tasks.list': 'Tasks checked',
  'tasks.add': 'Task created',
  'tasks.update': 'Task updated',
  'tasks.complete': 'Task completed',
  'reminders.list_upcoming': 'Upcoming reminders',
  'reminders.add': 'Reminder created',
  'reminders.complete': 'Reminder updated',
  'assets.list': 'Assets checked',
  'assets.add': 'Asset registered',
  'assets.add_maintenance': 'Service logged',
  'insurance.list': 'Policies checked',
  'insurance.upsert': 'Policy saved',
  'insurance.upcoming_renewals': 'Renewals checked',
  'documents.search': 'Vault searched',
  'dashboard.get_summary': 'Overview loaded',
  'search.all': 'Search complete',
};

function getToolMeta(tr: ChatToolResultEvent): {
  title: string;
  subtitle: string | null;
  route: NavRoute | null;
  Icon: typeof Wallet;
  accent: 'brand' | 'ai' | 'neutral';
} {
  const domain = tr.name.split('.')[0] ?? '';
  let route: NavRoute | null = null;
  let Icon: typeof Wallet = Sparkles;
  let accent: 'brand' | 'ai' | 'neutral' = 'brand';

  if (domain === 'finance') {
    route = '/(tabs)/finance';
    Icon = Wallet;
    accent = 'brand';
  } else if (domain === 'journal') {
    route = '/(tabs)/diary';
    Icon = BookOpen;
    accent = 'ai';
  } else if (domain === 'tasks' || domain === 'reminders') {
    route = '/tasks';
    Icon = CheckSquare;
    accent = 'brand';
  } else if (domain === 'assets' || domain === 'insurance') {
    route = '/assets';
    Icon = ShieldCheck;
    accent = 'brand';
  } else if (domain === 'documents') {
    route = '/vault';
    Icon = FolderOpen;
    accent = 'neutral';
  }

  let title = TOOL_LABELS[tr.name] ?? tr.name.replace(/[._]/g, ' ');
  let subtitle: string | null = null;

  if (tr.ok && tr.result && typeof tr.result === 'object') {
    const obj = tr.result as Record<string, unknown>;
    if (tr.name === 'finance.add_transaction') {
      if (obj.type === 'INCOME') title = 'Income logged';
      else if (obj.type === 'DEBT_PAYMENT') title = 'Debt payment logged';
      if (typeof obj.formattedAmount === 'string') {
        subtitle = typeof obj.note === 'string' && obj.note ? `${obj.formattedAmount} · ${obj.note}` : obj.formattedAmount;
      }
    } else if (typeof obj.formattedTotalExpense === 'string') {
      subtitle = `${obj.formattedTotalExpense} (${String(obj.expenseCount ?? 0)} logged)`;
    } else if (typeof obj.formattedTotalOutstanding === 'string') {
      subtitle = `${obj.formattedTotalOutstanding} outstanding`;
    } else if (typeof obj.formattedAmount === 'string') {
      subtitle = obj.formattedAmount;
    } else if (typeof obj.title === 'string' && obj.title) {
      subtitle = obj.title;
    } else if (Array.isArray(obj.policies)) {
      subtitle = `${obj.policies.length} ${obj.policies.length === 1 ? 'policy' : 'policies'}`;
    } else if (Array.isArray(obj.items)) {
      subtitle = `${obj.items.length} upcoming`;
    } else if (Array.isArray(obj.transactions)) {
      subtitle = `${obj.transactions.length} found`;
    }
  } else if (tr.ok && Array.isArray(tr.result)) {
    subtitle = `${tr.result.length} ${tr.result.length === 1 ? 'item' : 'items'}`;
  }

  return { title, subtitle, route, Icon, accent };
}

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
  const [providerBadge, setProviderBadge] = useState('Groq Free');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const scrollToEnd = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? draft).trim();
    if (!text || sending) return;

    setDraft('');
    setSending(true);
    const startedAt = Date.now();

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
          const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    text: payload.reply || m.text,
                    streaming: false,
                    durationSec,
                  }
                : m
            )
          );
          scrollToEnd();
        },
      });
    } catch (err) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const msg = err instanceof ApiError ? err.message : 'Unable to reach Verse AI.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text: msg,
                manualFallback: true,
                streaming: false,
                durationSec,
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
      {/* Header */}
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

              const hasTools = Boolean(msg.toolResults && msg.toolResults.length > 0);
              const groupExpanded = Boolean(expandedKeys[msg.id]);
              const failedCount = msg.toolResults?.filter((t) => !t.ok).length ?? 0;
              const toolCount = msg.toolResults?.length ?? 0;
              const statusLabel = msg.streaming
                ? 'Working...'
                : failedCount > 0
                  ? `${failedCount} failed${msg.durationSec ? ` · ${msg.durationSec}s` : ''}`
                  : `Worked for ${msg.durationSec ?? 1}s`;

              return (
                <View key={msg.id} style={styles.aiGroup}>
                  {/* Whisper-quiet collapsible "Worked for Xs" toggle (expands to show tool outputs only) */}
                  {hasTools || msg.streaming ? (
                    <View style={styles.workedWrap}>
                      <Pressable
                        onPress={() => (hasTools ? toggleExpand(msg.id) : undefined)}
                        disabled={!hasTools}
                        hitSlop={6}
                        style={styles.workedToggle}
                        accessibilityRole={hasTools ? 'button' : undefined}
                        accessibilityState={hasTools ? { expanded: groupExpanded } : undefined}
                      >
                        {msg.streaming ? (
                          <ActivityIndicator size={11} color={colors.textTertiary} />
                        ) : null}
                        <Text
                          style={[
                            styles.workedText,
                            { color: failedCount > 0 ? colors.statusDanger : colors.textTertiary },
                          ]}
                        >
                          {statusLabel}
                          {hasTools && toolCount > 1 ? ` · ${toolCount} actions` : ''}
                        </Text>
                        {hasTools ? (
                          groupExpanded ? (
                            <ChevronUp size={13} color={colors.textTertiary} />
                          ) : (
                            <ChevronDown size={13} color={colors.textTertiary} />
                          )
                        ) : null}
                      </Pressable>

                      {hasTools && groupExpanded ? (
                        <View
                          style={[
                            styles.actionTray,
                            { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
                          ]}
                        >
                          {msg.toolResults!.map((tr, idx) => {
                            const meta = getToolMeta(tr);
                            const IconComp = meta.Icon;
                            return (
                              <React.Fragment key={`${msg.id}-tr-${idx}`}>
                                {idx > 0 ? (
                                  <View
                                    style={[
                                      styles.actionDivider,
                                      { backgroundColor: colors.borderDefault },
                                    ]}
                                  />
                                ) : null}
                                <View style={styles.outputItem}>
                                  <View style={styles.outputHead}>
                                    {tr.ok ? (
                                      <IconComp size={12} color={colors.textTertiary} />
                                    ) : (
                                      <AlertCircle size={12} color={colors.statusDanger} />
                                    )}
                                    <Text
                                      style={[
                                        styles.actionTitle,
                                        {
                                          color: tr.ok
                                            ? colors.textSecondary
                                            : colors.statusDangerInk,
                                        },
                                      ]}
                                      numberOfLines={1}
                                    >
                                      {meta.title}
                                      <Text style={[styles.toolNameHint, { color: colors.textTertiary }]}>
                                        {`  ${tr.name}`}
                                      </Text>
                                    </Text>
                                    {tr.ok ? (
                                      <Check
                                        size={12}
                                        color={colors.statusSuccess}
                                        strokeWidth={2.5}
                                      />
                                    ) : null}
                                  </View>
                                  {!tr.ok ? (
                                    <Text
                                      style={[styles.errorLine, { color: colors.statusDanger }]}
                                      numberOfLines={2}
                                    >
                                      {formatCleanError(tr.error)}
                                    </Text>
                                  ) : null}
                                </View>
                              </React.Fragment>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  ) : null}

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

                  {/* Assistant Text Bubble (no duplicate spinner while Working... line is active) */}
                  {msg.text ? (
                    <MVCard style={styles.aiBubble}>
                      <Text style={[styles.aiText, { color: colors.textPrimary }]}>
                        {msg.text}
                      </Text>
                    </MVCard>
                  ) : null}

                  {/* Subtle Manual Navigation Strip on fallback/error */}
                  {msg.manualFallback ? (
                    <View style={styles.navStrip}>
                      <View style={styles.navStripHead}>
                        <Compass size={12} color={colors.textTertiary} />
                        <Text style={[styles.navStripLabel, { color: colors.textTertiary }]}>
                          Open manually
                        </Text>
                      </View>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.navPills}
                      >
                        {MANUAL_NAV_ITEMS.map(({ label, route, Icon }) => (
                          <Pressable
                            key={route}
                            onPress={() => router.push(route)}
                            style={({ pressed }) => [
                              styles.navPill,
                              {
                                backgroundColor: pressed ? colors.bgSubtle : colors.bgSurface,
                                borderColor: colors.borderDefault,
                              },
                            ]}
                          >
                            <Icon size={13} color={colors.brandPrimary} />
                            <Text style={[styles.navPillText, { color: colors.textPrimary }]}>
                              {label}
                            </Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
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
  thread: { padding: spacing.lg, gap: 14, flexGrow: 1 },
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
  aiGroup: { gap: 8, alignItems: 'flex-start', width: '100%' },
  aiBubble: { maxWidth: '92%', paddingHorizontal: 14, paddingVertical: 12 },
  aiText: { fontFamily: fonts.bodyRegular, fontSize: 13.5, lineHeight: 20 },
  workedWrap: { width: '92%', gap: 6 },
  workedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 2,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  workedText: { fontFamily: fonts.bodyMedium, fontSize: 12 },
  actionTray: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  outputItem: { paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  outputHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionTitle: { fontFamily: fonts.bodySemiBold, fontSize: 12, flex: 1 },
  toolNameHint: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 10.5,
  },
  actionDivider: { height: 1 },
  errorLine: { fontFamily: fonts.bodyRegular, fontSize: 11.5, lineHeight: 16 },
  confirmCard: { width: '100%', gap: 9, padding: 14 },
  confirmHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  confirmTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  confirmTitle: { fontFamily: fonts.displayBold, fontSize: 14 },
  confirmBody: { fontFamily: fonts.bodyRegular, fontSize: 12.5, lineHeight: 18 },
  confirmBtns: { flexDirection: 'row', gap: 8 },
  navStrip: { width: '100%', gap: 6, marginTop: 2 },
  navStripHead: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 2 },
  navStripLabel: { fontFamily: fonts.bodyMedium, fontSize: 11, letterSpacing: 0.2 },
  navPills: { gap: 7, paddingRight: 8 },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  navPillText: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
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
