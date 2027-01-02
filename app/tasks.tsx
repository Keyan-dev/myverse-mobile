import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Pencil,
  Plus,
  Repeat,
  Trash2,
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
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [addKind, setAddKind] = useState<'TASK' | 'REMINDER'>('TASK');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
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

  const openAdd = () => {
    setEditingTask(null);
    setAddKind(tab === 'reminders' ? 'REMINDER' : 'TASK');
    setTitle('');
    setNotes('');
    setDueDate(getTodayDateString());
    setPriority('MEDIUM');
    setCadence('NONE');
    setAddOpen(true);
  };

  const openEditTask = (t: TaskItem) => {
    setEditingTask(t);
    setAddKind('TASK');
    setTitle(t.title);
    setNotes(t.notes ?? '');
    setDueDate(t.dueAt ? t.dueAt.slice(0, 10) : '');
    setPriority(t.priority);
    setAddOpen(true);
  };

  const handleCompleteTask = async (id: string) => {
    await apiRequest(`/api/tasks/${id}/complete`, { method: 'POST' });
    await loadData(true);
  };

  const handleReopenTask = async (id: string) => {
    await apiRequest(`/api/tasks/${id}/reopen`, { method: 'POST' });
    await loadData(true);
  };

  const handleDeleteTask = (t: TaskItem) => {
    Alert.alert('Delete Task', `Remove "${t.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/api/tasks/${t.id}`, { method: 'DELETE' });
            await loadData(true);
          } catch (err) {
            Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
          }
        },
      },
    ]);
  };

  const handleCompleteReminder = async (id: string) => {
    await apiRequest(`/api/reminders/${id}/complete`, { method: 'POST' });
    await loadData(true);
  };

  const handleDeleteReminder = (r: { id: string; title: string }) => {
    Alert.alert('Delete Reminder', `Remove "${r.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/api/reminders/${r.id}`, { method: 'DELETE' });
            await loadData(true);
          } catch (err) {
            Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
          }
        },
      },
    ]);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Enter a short title.');
      return;
    }
    setSaving(true);
    try {
      if (editingTask) {
        await apiRequest(`/api/tasks/${editingTask.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: title.trim(),
            notes: notes.trim() || null,
            priority,
            dueAt: dueDate.trim() ? `${dueDate.trim()}T18:00:00+05:30` : null,
          }),
        });
      } else if (addKind === 'TASK') {
        await apiRequest('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            notes: notes.trim() || undefined,
            priority,
            dueAt: dueDate.trim() ? `${dueDate.trim()}T18:00:00+05:30` : undefined,
          }),
        });
      } else {
        await apiRequest('/api/reminders', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            cadence,
            dueAt: `${dueDate.trim() || getTodayDateString()}T09:00:00+05:30`,
          }),
        });
      }
      setAddOpen(false);
      setEditingTask(null);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Check fields.');
    } finally {
      setSaving(false);
    }
  };

  const overdueItems = upcoming.filter((i) => i.overdue);
  const nextItems = upcoming.filter((i) => !i.overdue);
  const doneTasks = tasks.filter((t) => t.status === 'DONE').slice(0, 5);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <MVNavHeader
        title="Tasks & Reminders"
        right={
          <MVButton
            label="Add"
            compact
            onPress={openAdd}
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
                  actionLabel="Add Task"
                  onAction={openAdd}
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
                    <Pressable
                      hitSlop={8}
                      onPress={() => handleDeleteTask(t)}
                      style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                    >
                      <Trash2 size={13} color={colors.statusDanger} />
                    </Pressable>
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
            <MVEmptyState
              title="No tasks yet"
              subtitle="Tap Add to create your first task."
              actionLabel="Add Task"
              onAction={openAdd}
            />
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
                    {t.notes ? ` · ${t.notes}` : ''}
                  </Text>
                </View>
                <View style={styles.rowActions}>
                  <Pressable
                    hitSlop={8}
                    onPress={() => openEditTask(t)}
                    accessibilityLabel="Edit task"
                    style={[styles.miniBtn, { backgroundColor: colors.bgSubtle }]}
                  >
                    <Pencil size={13} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable
                    hitSlop={8}
                    onPress={() => handleDeleteTask(t)}
                    accessibilityLabel="Delete task"
                    style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                  >
                    <Trash2 size={13} color={colors.statusDanger} />
                  </Pressable>
                </View>
              </MVCard>
            ))
          )
        ) : reminders.length === 0 ? (
          <MVEmptyState
            title="No reminders yet"
            subtitle="Add recurring bill or renewal reminders."
            actionLabel="Add Reminder"
            onAction={openAdd}
          />
        ) : (
          reminders.map((r) => (
            <MVCard key={r.id} style={styles.itemRow}>
              <Repeat size={19} color={colors.brandPrimary} />
              <View style={styles.flex1}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{r.title}</Text>
                <Text style={[styles.rowSub, { color: colors.textTertiary }]}>
                  {r.cadence} · Next {r.dueAt.slice(0, 10)}
                </Text>
              </View>
              <View style={styles.rowActions}>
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
                <Pressable
                  hitSlop={8}
                  onPress={() => handleDeleteReminder(r)}
                  accessibilityLabel="Delete reminder"
                  style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                >
                  <Trash2 size={13} color={colors.statusDanger} />
                </Pressable>
              </View>
            </MVCard>
          ))
        )}
      </ScrollView>

      <MVSheetModal
        visible={addOpen}
        title={editingTask ? 'Edit Task' : 'Add Task or Reminder'}
        onClose={() => {
          setAddOpen(false);
          setEditingTask(null);
        }}
      >
        {!editingTask ? (
          <MVSegmentedControl<'TASK' | 'REMINDER'>
            items={[
              { key: 'TASK', label: 'Task' },
              { key: 'REMINDER', label: 'Reminder' },
            ]}
            value={addKind}
            onChange={setAddKind}
          />
        ) : null}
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
        {addKind === 'TASK' ? (
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Notes (optional)"
            placeholderTextColor={colors.textTertiary}
            multiline
            style={[
              styles.input,
              { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary, minHeight: 72, textAlignVertical: 'top' },
            ]}
          />
        ) : null}
        <TextInput
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="Due date YYYY-MM-DD"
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
          <MVSegmentedControl<'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'>
            items={[
              { key: 'NONE', label: 'Once' },
              { key: 'DAILY', label: 'Daily' },
              { key: 'WEEKLY', label: 'Wk' },
              { key: 'MONTHLY', label: 'Mo' },
              { key: 'YEARLY', label: 'Yr' },
            ]}
            value={cadence}
            onChange={setCadence}
          />
        )}
        <MVButton label={editingTask ? 'Update Task' : 'Save'} loading={saving} onPress={handleSave} />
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
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniBtn: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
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
