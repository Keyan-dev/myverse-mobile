import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MVBadge,
  MVButton,
  MVCard,
  MVDateStepper,
  MVEmptyState,
  MVSectionLabel,
  MVSegmentedControl,
  MVSheetModal,
} from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, radius, shadows, spacing } from '@/design/tokens';
import { VerseAvatar } from '@/design/VerseAvatar';
import { apiRequest, ApiError } from '@/lib/apiClient';
import {
  formatDateStepperLabel,
  formatMinorToRupees,
  formatTimeIst,
  getTodayDateString,
  shiftDateString,
} from '@/lib/format';
import type { DayJournalView, JournalEntryItem } from '@/lib/types';

type EntryType = 'EVENT' | 'NOTE' | 'REFLECTION' | 'MILESTONE';
const MOODS = ['Energized', 'Good', 'Focused', 'Tired', 'Grateful'];

export default function DailyDiaryScreen() {
  const { colors } = useTheme();
  const [date, setDate] = useState(getTodayDateString());
  const [day, setDay] = useState<DayJournalView | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summarizing, setSummarizing] = useState(false);

  // Log / Edit Event sheet
  const [logOpen, setLogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntryItem | null>(null);
  const [entryType, setEntryType] = useState<EntryType>('EVENT');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit summary sheet
  const [editOpen, setEditOpen] = useState(false);
  const [narrativeDraft, setNarrativeDraft] = useState('');

  const loadDay = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await apiRequest<DayJournalView>(`/api/journal/day/${date}`);
        setDay(res);
      } catch (err) {
        Alert.alert('Diary Error', err instanceof ApiError ? err.message : 'Unable to load diary.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [date]
  );

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  const openNewEntry = () => {
    setEditingEntry(null);
    setEntryType('EVENT');
    setTitle('');
    setContent('');
    setMood(null);
    setLogOpen(true);
  };

  const openEditEntry = (entry: JournalEntryItem) => {
    setEditingEntry(entry);
    setEntryType(entry.entryType);
    setTitle(entry.title ?? '');
    setContent(entry.content);
    setMood(
      entry.mood
        ? MOODS.find((m) => m.toLowerCase() === entry.mood?.toLowerCase()) ?? entry.mood
        : null
    );
    setLogOpen(true);
  };

  const handleDeleteEntry = (entry: JournalEntryItem) => {
    Alert.alert('Delete Diary Entry', `Remove "${entry.title || entry.content.slice(0, 40)}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/api/journal/entries/${entry.id}`, { method: 'DELETE' });
            await loadDay(true);
          } catch (err) {
            Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
          }
        },
      },
    ]);
  };

  const handleSummarize = async (forceRegenerate = false) => {
    setSummarizing(true);
    try {
      await apiRequest(`/api/journal/day/${date}/summarize`, {
        method: 'POST',
        body: JSON.stringify({ forceRegenerate }),
      });
      await loadDay(true);
    } catch (err) {
      Alert.alert(
        'Summary unavailable',
        err instanceof ApiError ? err.message : 'You can still write your reflection manually.'
      );
    } finally {
      setSummarizing(false);
    }
  };

  const handleSaveEntry = async () => {
    if (!content.trim()) {
      Alert.alert('Add details', 'Write what happened for this diary entry.');
      return;
    }
    setSaving(true);
    try {
      if (editingEntry) {
        await apiRequest(`/api/journal/entries/${editingEntry.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            entryType,
            title: title.trim() || null,
            content: content.trim(),
            mood: mood ?? null,
          }),
        });
      } else {
        await apiRequest('/api/journal/entries', {
          method: 'POST',
          body: JSON.stringify({
            entryType,
            title: title.trim() || undefined,
            content: content.trim(),
            mood: mood ?? undefined,
            occurredAt: `${date}T${formatTimeIst(new Date().toISOString()) || '12:00'}:00+05:30`,
          }),
        });
      }
      setLogOpen(false);
      setEditingEntry(null);
      await loadDay(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSummaryEdit = async () => {
    if (!narrativeDraft.trim()) return;
    setSaving(true);
    try {
      await apiRequest(`/api/journal/summaries/${date}`, {
        method: 'PATCH',
        body: JSON.stringify({ narrative: narrativeDraft.trim() }),
      });
      setEditOpen(false);
      await loadDay(true);
    } catch (err) {
      Alert.alert('Update failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const dayExpenses = day?.finance?.expenses ?? [];
  const timeline = day
    ? [
        ...(day.entries ?? []).map((e) => ({
          key: `e-${e.id}`,
          time: formatTimeIst(e.occurredAt),
          sortAt: e.occurredAt,
          tag: e.entryType,
          tone:
            e.entryType === 'MILESTONE'
              ? ('brand' as const)
              : e.entryType === 'EVENT'
                ? ('success' as const)
                : ('neutral' as const),
          title: e.title || e.content.slice(0, 48),
          sub: e.mood ? `mood: ${e.mood}` : e.title ? e.content : 'Diary note',
          entry: e,
        })),
        ...dayExpenses.map((tx) => ({
          key: `tx-${tx.id}`,
          time: formatTimeIst(tx.occurredAt),
          sortAt: tx.occurredAt,
          tag: 'EXPENSE',
          tone: 'danger' as const,
          title: `${tx.note || tx.categoryName || 'Expense'} · -${tx.formattedAmount}`,
          sub: `${tx.categoryName ?? 'Finance'} · synced`,
          entry: null as JournalEntryItem | null,
        })),
        ...(day.completedTasks ?? []).map((tk) => ({
          key: `tk-${tk.id}`,
          time: tk.completedAt ? formatTimeIst(tk.completedAt) : '--:--',
          sortAt: tk.completedAt ?? `${date}T23:59:00Z`,
          tag: 'TASK DONE',
          tone: 'neutral' as const,
          title: tk.title,
          sub: 'Completed from Tasks',
          entry: null as JournalEntryItem | null,
        })),
      ].sort((a, b) => a.sortAt.localeCompare(b.sortAt))
    : [];

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDay(true)}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Daily Diary</Text>
        </View>

        <MVDateStepper
          label={formatDateStepperLabel(date)}
          onPrev={() => setDate((d) => shiftDateString(d, -1))}
          onNext={() => setDate((d) => shiftDateString(d, 1))}
        />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
          </View>
        ) : day ? (
          <>
            <View style={styles.statsRow}>
              <MVCard elevated={false} style={styles.statBox}>
                <Text style={[styles.statVal, { color: colors.textPrimary }]}>
                  {day.finance?.formattedTotalExpense ??
                    formatMinorToRupees(day.statsSnapshot?.totalExpenseMinor ?? '0')}
                </Text>
                <Text style={[styles.statLbl, { color: colors.textTertiary }]}>Spent</Text>
              </MVCard>
              <MVCard elevated={false} style={styles.statBox}>
                <Text style={[styles.statVal, { color: colors.textPrimary }]}>
                  {day.completedTasks.length}
                </Text>
                <Text style={[styles.statLbl, { color: colors.textTertiary }]}>Tasks Done</Text>
              </MVCard>
              <MVCard elevated={false} style={styles.statBox}>
                <Text style={[styles.statVal, { color: colors.textPrimary }]}>
                  {day.entries.length}
                </Text>
                <Text style={[styles.statLbl, { color: colors.textTertiary }]}>Events</Text>
              </MVCard>
            </View>

            <MVCard tone="ai" style={styles.summaryCard}>
              <View style={styles.sumTop}>
                <View style={styles.sumTitleRow}>
                  <VerseAvatar size={24} />
                  <Text style={[styles.sumTitle, { color: colors.brandAiInk }]}>
                    Verse AI Daily Summary
                  </Text>
                </View>
                {day.summary?.isEdited ? <MVBadge label="Edited" tone="ai" /> : null}
              </View>

              {day.summary ? (
                <>
                  <Text style={[styles.narrative, { color: colors.brandAiInk }]}>
                    &ldquo;{day.summary.narrative}&rdquo;
                  </Text>
                  {day.summary.highlights.length > 0 ? (
                    <View style={styles.bullets}>
                      {day.summary.highlights.map((h, i) => (
                        <Text key={i} style={[styles.bullet, { color: colors.brandAiInk }]}>
                          •  {h}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  <View style={styles.sumBtns}>
                    <MVButton
                      label="Edit"
                      variant="outline"
                      compact
                      leftIcon={<Pencil size={13} color={colors.brandAiInk} />}
                      onPress={() => {
                        setNarrativeDraft(day.summary?.narrative ?? '');
                        setEditOpen(true);
                      }}
                      style={styles.flex1}
                    />
                    <MVButton
                      label="Regenerate AI"
                      variant="ai"
                      compact
                      loading={summarizing}
                      leftIcon={<RefreshCw size={13} color="#FFFFFF" />}
                      onPress={() => handleSummarize(true)}
                      style={styles.flex1}
                    />
                  </View>
                </>
              ) : (
                <>
                  <Text style={[styles.narrative, { color: colors.brandAiInk }]}>
                    No summary saved yet. Generation uses exact backend stats and Groq free tier
                    only when you tap below.
                  </Text>
                  <MVButton
                    label="Generate Summary (Verse AI)"
                    variant="ai"
                    loading={summarizing}
                    onPress={() => handleSummarize(false)}
                  />
                </>
              )}
            </MVCard>

            <View style={styles.tlSection}>
              <MVSectionLabel>TIMELINE</MVSectionLabel>
              {timeline.length === 0 ? (
                <MVEmptyState
                  title="Your page for this day is blank"
                  subtitle="Log a morning note, milestone, or expense to build today's story."
                  actionLabel="Log First Event"
                  onAction={openNewEntry}
                />
              ) : (
                timeline.map((row) => (
                  <MVCard key={row.key} elevated={false} style={styles.tlRow}>
                    <Text style={[styles.tlTime, { color: colors.textTertiary }]}>{row.time}</Text>
                    <View style={styles.flex1}>
                      <View style={styles.tlHead}>
                        <MVBadge label={row.tag} tone={row.tone} />
                        <Text
                          style={[styles.tlTitle, { color: colors.textPrimary }]}
                          numberOfLines={1}
                        >
                          {row.title}
                        </Text>
                      </View>
                      <Text style={[styles.tlSub, { color: colors.textTertiary }]} numberOfLines={2}>
                        {row.sub}
                      </Text>
                    </View>
                    {row.entry ? (
                      <View style={styles.rowActions}>
                        <Pressable
                          hitSlop={8}
                          onPress={() => openEditEntry(row.entry!)}
                          accessibilityLabel="Edit diary entry"
                          style={[styles.miniBtn, { backgroundColor: colors.bgSubtle }]}
                        >
                          <Pencil size={13} color={colors.textSecondary} />
                        </Pressable>
                        <Pressable
                          hitSlop={8}
                          onPress={() => handleDeleteEntry(row.entry!)}
                          accessibilityLabel="Delete diary entry"
                          style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                        >
                          <Trash2 size={13} color={colors.statusDanger} />
                        </Pressable>
                      </View>
                    ) : null}
                  </MVCard>
                ))
              )}
            </View>
          </>
        ) : null}
      </ScrollView>

      <Pressable
        onPress={openNewEntry}
        style={[styles.fab, { backgroundColor: colors.textPrimary }, shadows.card]}
        accessibilityRole="button"
        accessibilityLabel="Log Event"
      >
        <Plus size={16} color={colors.bgSurface} strokeWidth={2.5} />
        <Text style={[styles.fabText, { color: colors.bgSurface }]}>Log Event</Text>
      </Pressable>

      <MVSheetModal
        visible={logOpen}
        title={editingEntry ? 'Edit Diary Entry' : 'Log Diary Event'}
        onClose={() => {
          setLogOpen(false);
          setEditingEntry(null);
        }}
      >
        <MVSegmentedControl<EntryType>
          items={[
            { key: 'EVENT', label: 'Event' },
            { key: 'NOTE', label: 'Note' },
            { key: 'MILESTONE', label: 'Milestone' },
          ]}
          value={entryType}
          onChange={setEntryType}
        />
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Short title (optional)"
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <TextInput
          value={content}
          onChangeText={setContent}
          placeholder="What happened today?"
          placeholderTextColor={colors.textTertiary}
          multiline
          numberOfLines={4}
          style={[
            styles.input,
            styles.textArea,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <View style={styles.moodRow}>
          {MOODS.map((m) => {
            const active = mood === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMood(active ? null : m)}
                style={[
                  styles.moodChip,
                  {
                    backgroundColor: active ? colors.brandPrimary : colors.bgSurface,
                    borderColor: active ? colors.brandPrimary : colors.borderDefault,
                  },
                ]}
              >
                <Text style={[styles.moodText, { color: active ? '#FFFFFF' : colors.textPrimary }]}>
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <MVButton
          label={editingEntry ? 'Update Entry' : 'Save Entry'}
          loading={saving}
          onPress={handleSaveEntry}
        />
      </MVSheetModal>

      <MVSheetModal
        visible={editOpen}
        title="Edit Daily Summary"
        onClose={() => setEditOpen(false)}
      >
        <TextInput
          value={narrativeDraft}
          onChangeText={setNarrativeDraft}
          multiline
          numberOfLines={5}
          style={[
            styles.input,
            styles.textArea,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <MVButton label="Save Changes" loading={saving} onPress={handleSaveSummaryEdit} />
      </MVSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  content: { paddingHorizontal: spacing.lg + 2, paddingTop: spacing.sm, paddingBottom: 88, gap: 13 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: fonts.displayExtraBold, fontSize: 24, letterSpacing: -0.5 },
  center: { paddingVertical: 60, alignItems: 'center' },
  statsRow: { flexDirection: 'row', gap: 9 },
  statBox: { flex: 1, paddingVertical: 11, paddingHorizontal: 8, alignItems: 'center', gap: 2 },
  statVal: { fontFamily: fonts.displayBold, fontSize: 15.5 },
  statLbl: { fontFamily: fonts.bodyMedium, fontSize: 10.5 },
  summaryCard: { gap: 10, padding: 16 },
  sumTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sumTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sumTitle: { fontFamily: fonts.displayBold, fontSize: 15 },
  narrative: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 19 },
  bullets: { gap: 3 },
  bullet: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17 },
  sumBtns: { flexDirection: 'row', gap: 8 },
  tlSection: { gap: 8 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  tlTime: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, width: 42 },
  tlHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  tlTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13, flex: 1 },
  tlSub: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 2 },
  rowActions: { flexDirection: 'row', gap: 6 },
  miniBtn: { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  fabText: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
  },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  moodChip: { borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  moodText: { fontFamily: fonts.bodyMedium, fontSize: 12 },
});
