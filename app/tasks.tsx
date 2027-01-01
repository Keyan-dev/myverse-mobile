import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Plus,
  Repeat,
} from 'lucide-react-native';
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
  MVEmptyState,
  MVNavHeader,
  MVSectionLabel,
  MVSegmentedControl,
  MVSheetModal,
} from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, spacing } from '@/design/tokens';
import { apiRequest, ApiError } from '@/lib/apiClient';
import { daysUntilDate, getTodayDateString } from '@/lib/format';
import type { ReminderItem, TaskItem, UpcomingItem } from '@/lib/types';

type SubTab = 'upcoming' | 'tasks' | 'reminders';

export default function TasksScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<SubTab>('upcoming');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [upcoming, setUpcoming] = useState<UpcomingItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);

  const [addOpen, setAddOpen] = useState(false);
  const [addKind, setAddKind] = useState<'TASK' | 'REMINDER'>('TASK');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(getTodayDateString());
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [cadence, setCadence] = useState<'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'>('NONE');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [upRes, tkRes, rmRes] = await Promise.all([
        apiRequest<{ items: UpcomingItem[] }>('/api/tasks/upcoming?days=30&includeOverdue=true'),
        apiRequest<{ tasks: TaskItem[] }>('/api/tasks'),
        apiRequest<{ reminders: ReminderItem[] }>('/api/reminders'),
      ]);
      setUpcoming(upRes.items);
      setTasks(tkRes.tasks);
      setReminders(rmRes.reminders);
    } catch (err) {
      Alert.alert('Load failed', err instanceof ApiError ? err.message : 'Unable to load tasks.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCompleteTask = async (id: string) => {
    await apiRequest(`/api/tasks/${id}/complete`, { method: 'POST' });
    await loadData(true);
  };

  const handleReopenTask = async (id: string) => {
    await apiRequest(`/api/tasks/${id}/reopen`, { method: 'POST' });
    await loadData(true);
  };

  const handleCompleteReminder = async (id: string) => {
    await apiRequest(`/api/reminders/${id}/complete`, { method: 'POST' });
    await loadData(true);
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Enter a short title.');
      return;
    }
    setSaving(true);
    try {
      if (addKind === 'TASK') {
        await apiRequest('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            priority,
            dueAt: dueDate ? `${dueDate}T18:00:00+05:30` : undefined,
          }),
        });
      } else {
        await apiRequest('/api/reminders', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            cadence,
            nextDueAt: `${dueDate || getTodayDateString()}T09:00:00+05:30`,
          }),
        });
      }
      setAddOpen(false);
      setTitle('');
      await loadData(true);
    } catch (err) {
      Alert.alert('Create failed', err instanceof ApiError ? err.message : 'Check fields.');
    } finally {
      setSaving(false);
    }
  };

  const overdueItems = upcoming.filter((i) => i.isOverdue);
  const nextItems = upcoming.filter((i) => !i.isOverdue);
  const doneTasks = tasks.filter((t) => t.status === 'DONE').slice(0, 5);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <MVNavHeader
        title="Tasks & Reminders"
        right={
          <MVButton
            label="+ Add"
            compact
            onPress={() => setAddOpen(true)}
            leftIcon={<Plus size={14} color="#FFFFFF" />}
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <Text style={[styles.subtitle, { color: colors.textTertiary }]}>
          Next 30 days · {overdueItems.length} overdue
        </Text>

        <MVSegmentedControl<SubTab>
          items={[
            { key: 'upcoming', label: 'Upcoming' },
            { key: 'tasks', label: 'Tasks' },
            { key: 'reminders', label: 'Reminders' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
          </View>
        ) : tab === 'upcoming' ? (
          <>
            {overdueItems.length > 0 ? (
              <View style={styles.section}>
                <MVSectionLabel>OVERDUE</MVSectionLabel>
                {overdueItems.map((item) => (
                  <MVCard key={`${item.sourceType}-${item.id}`} tone="danger" elevated={false} style={styles.ovCard}>
                    <View style={styles.ovTop}>
                      <AlertCircle size={18} color={colors.statusDanger} />
                      <View style={styles.flex1}>
                        <Text style={[styles.rowTitle, { color: colors.statusDangerInk }]}>
                          {item.title}
                        </Text>
                        <Text style={[styles.rowSub, { color: colors.statusDanger }]}>
                          Due {item.dueAt.slice(0, 10)} · {Math.abs(daysUntilDate(item.dueAt.slice(0, 10)))}d overdue
                        </Text>
                      </View>
                      <MVBadge label={item.priority ?? 'HIGH'} tone="danger" />
                    </View>
                    <MVButton
                      label="Mark Complete"
                      variant="outline"
                      compact
                      onPress={() =>
                        item.sourceType === 'TASK'
                          ? handleCompleteTask(item.id)
                          : handleCompleteReminder(item.id)
                      }
                    />
                  </MVCard>
                ))}
              </View>
            ) : null}

            <View style={styles.section}>
              <MVSectionLabel>NEXT 30 DAYS</MVSectionLabel>
              {nextItems.length === 0 ? (
                <MVEmptyState
                  title="All clear for the next 30 days!"
                  subtitle="Add a task or recurring reminder to stay ahead."
                />
              ) : (
                nextItems.map((item) => {
                  const days = daysUntilDate(item.dueAt.slice(0, 10));
                  return (
                    <MVCard key={`${item.sourceType}-${item.id}`} style={styles.itemRow}>
                      <Pressable
                        hitSlop={8}
                        onPress={() =>
                          item.sourceType === 'TASK'
                            ? handleCompleteTask(item.id)
                            : handleCompleteReminder(item.id)
                        }
                      >
                        {item.sourceType === 'TASK' ? (
                          <Circle size={20} color={colors.textTertiary} />
                        ) : (
                          <Repeat size={19} color={colors.brandPrimary} />
                        )}
                      </Pressable>
                      <View style={styles.flex1}>
                        <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                        <Text style={[styles.rowSub, { color: colors.textTertiary }]}>
                          {item.sourceType === 'TASK'
                            ? `Task · ${item.priority ?? 'MEDIUM'} · ${item.dueAt.slice(0, 10)}`
                            : `Reminder · ${item.cadence ?? 'One-time'} · ${item.dueAt.slice(0, 10)}`}
                        </Text>
                      </View>
                      <MVBadge
                        label={days === 0 ? 'Today' : `${days}d`}
                        tone={item.priority === 'HIGH' ? 'danger' : item.sourceType === 'REMINDER' ? 'brand' : 'neutral'}
                      />
                    </MVCard>
                  );
                })
              )}
            </View>

            {doneTasks.length > 0 ? (
              <View style={styles.section}>
                <MVSectionLabel>RECENTLY COMPLETED</MVSectionLabel>
                {doneTasks.map((t) => (
                  <MVCard key={t.id} tone="subtle" elevated={false} style={styles.itemRow}>
                    <Pressable hitSlop={8} onPress={() => handleReopenTask(t.id)}>
                      <CheckCircle2 size={20} color={colors.statusSuccess} />
                    </Pressable>
                    <View style={styles.flex1}>
                      <Text style={[styles.rowTitle, { color: colors.textSecondary }]}>{t.title}</Text>
                    </View>
                    <MVBadge label="Done" tone="success" />
                  </MVCard>
                ))}
              </View>
            ) : null}

            <MVCard tone="brand" elevated={false} style={styles.tipCard}>
              <Text style={[styles.tipText, { color: colors.textPrimary }]}>
                Completing a recurring reminder automatically advances its next due date (leap-year
                &amp; month-end safe).
              </Text>
            </MVCard>
          </>
        ) : tab === 'tasks' ? (
          tasks.length === 0 ? (
            <MVEmptyState title="No tasks yet" subtitle="Tap + Add to create your first task." />
          ) : (
            tasks.map((t) => (
              <MVCard key={t.id} style={styles.itemRow}>
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    t.status === 'OPEN' ? handleCompleteTask(t.id) : handleReopenTask(t.id)
                  }
                >
                  {t.status === 'DONE' ? (
                    <CheckCircle2 size={20} color={colors.statusSuccess} />
                  ) : (
                    <Circle size={20} color={colors.textTertiary} />
                  )}
                </Pressable>
                <View style={styles.flex1}>
                  <Text
                    style={[
                      styles.rowTitle,
                      { color: t.status === 'DONE' ? colors.textTertiary : colors.textPrimary },
                    ]}
                  >
                    {t.title}
                  </Text>
                  <Text style={[styles.rowSub, { color: colors.textTertiary }]}>
                    {t.priority} · {t.dueAt ? t.dueAt.slice(0, 10) : 'No due date'}
                  </Text>
                </View>
                <MVBadge label={t.status} tone={t.status === 'DONE' ? 'success' : 'neutral'} />
              </MVCard>
            ))
          )
        ) : reminders.length === 0 ? (
          <MVEmptyState title="No reminders yet" subtitle="Add recurring bill or renewal reminders." />
        ) : (
          reminders.map((r) => (
            <MVCard key={r.id} style={styles.itemRow}>
              <Repeat size={19} color={colors.brandPrimary} />
              <View style={styles.flex1}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{r.title}</Text>
                <Text style={[styles.rowSub, { color: colors.textTertiary }]}>
                  {r.cadence} · Next {r.nextDueAt.slice(0, 10)}
                </Text>
              </View>
              {r.status === 'ACTIVE' ? (
                <MVButton
                  label="Done"
                  variant="soft"
                  compact
                  onPress={() => handleCompleteReminder(r.id)}
                />
              ) : (
                <MVBadge label="DONE" tone="success" />
              )}
            </MVCard>
          ))
        )}
      </ScrollView>

      <MVSheetModal visible={addOpen} title="Add Task or Reminder" onClose={() => setAddOpen(false)}>
        <MVSegmentedControl<'TASK' | 'REMINDER'>
          items={[
            { key: 'TASK', label: 'Task' },
            { key: 'REMINDER', label: 'Reminder' },
          ]}
          value={addKind}
          onChange={setAddKind}
        />
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Title (e.g. Pay electricity bill)"
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <TextInput
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        {addKind === 'TASK' ? (
          <MVSegmentedControl<'LOW' | 'MEDIUM' | 'HIGH'>
            items={[
              { key: 'LOW', label: 'Low' },
              { key: 'MEDIUM', label: 'Medium' },
              { key: 'HIGH', label: 'High' },
            ]}
            value={priority}
            onChange={setPriority}
          />
        ) : (
          <MVSegmentedControl<'NONE' | 'MONTHLY' | 'YEARLY'>
            items={[
              { key: 'NONE', label: 'Once' },
              { key: 'MONTHLY', label: 'Monthly' },
              { key: 'YEARLY', label: 'Yearly' },
            ]}
            value={cadence === 'DAILY' || cadence === 'WEEKLY' ? 'NONE' : cadence}
            onChange={setCadence}
          />
        )}
        <MVButton label="Save" loading={saving} onPress={handleCreate} />
      </MVSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  content: { paddingHorizontal: spacing.lg + 2, paddingTop: 4, paddingBottom: spacing.xxl, gap: 13 },
  subtitle: { fontFamily: fonts.bodyMedium, fontSize: 12.5 },
  center: { paddingVertical: 60, alignItems: 'center' },
  section: { gap: 8 },
  ovCard: { gap: 10, padding: 14 },
  ovTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13 },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13.5 },
  rowSub: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 1 },
  tipCard: { padding: 12 },
  tipText: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
  },
});
