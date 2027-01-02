import { useRouter } from 'expo-router';
import {
  AlertCircle,
  Bell,
  ChevronRight,
  Repeat,
  Search,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  MVSectionLabel,
  MVSheetModal,
} from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, radius, shadows, spacing } from '@/design/tokens';
import { VerseAvatar } from '@/design/VerseAvatar';
import { apiRequest, ApiError } from '@/lib/apiClient';
import {
  daysUntilDate,
  formatMinorToRupees,
  formatReadableDate,
  formatRelativeTime,
  getTodayDateString,
} from '@/lib/format';
import type { DashboardResponse, UpcomingItem } from '@/lib/types';

export default function HomeDashboardScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [upcoming, setUpcoming] = useState<UpcomingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Global search modal
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchResults, setSearchResults] = useState<Record<string, unknown[]> | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [dash, up] = await Promise.all([
        apiRequest<DashboardResponse>('/api/dashboard'),
        apiRequest<{ items: UpcomingItem[] }>('/api/tasks/upcoming?days=30&includeOverdue=true'),
      ]);
      setDashboard(dash);
      setUpcoming(up.items.slice(0, 4));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearchBusy(true);
    try {
      const res = await apiRequest<{ results: Record<string, unknown[]> }>(
        `/api/search?q=${encodeURIComponent(q)}`
      );
      setSearchResults(res.results ?? {});
    } catch {
      setSearchResults({});
    } finally {
      setSearchBusy(false);
    }
  };

  const todayLabel = `${formatReadableDate(getTodayDateString(), true)} · IST`;

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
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
        {/* Header — matches Figma 02-home.png */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.brand, { color: colors.textPrimary }]}>MyVerse</Text>
            <Text style={[styles.dateSub, { color: colors.textTertiary }]}>{todayLabel}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setSearchOpen(true)}
              accessibilityLabel="Global search"
              style={[
                styles.iconBtn,
                { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
              ]}
            >
              <Search size={18} color={colors.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityLabel="Pending confirmations and settings"
              style={[
                styles.iconBtn,
                { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
              ]}
            >
              <Bell size={18} color={colors.textPrimary} />
              {dashboard && dashboard.pendingActionCount > 0 ? (
                <View style={[styles.bellBadge, { backgroundColor: colors.statusDanger }]}>
                  <Text style={styles.bellBadgeText}>
                    {dashboard.pendingActionCount > 9 ? '9+' : dashboard.pendingActionCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
            <Text style={[styles.stateText, { color: colors.textTertiary }]}>
              Loading your day...
            </Text>
          </View>
        ) : error ? (
          <MVCard tone="danger" elevated={false} style={styles.errorCard}>
            <AlertCircle size={18} color={colors.statusDanger} />
            <View style={styles.flex1}>
              <Text style={[styles.errorTitle, { color: colors.statusDangerInk }]}>{error}</Text>
            </View>
            <MVButton label="Retry" variant="outline" compact onPress={() => loadData()} />
          </MVCard>
        ) : dashboard ? (
          <>
            {/* 2-up KPI Row */}
            <View style={styles.kpiRow}>
              <Pressable style={styles.flex1} onPress={() => router.push('/(tabs)/finance')}>
                <MVCard style={styles.kpiCard}>
                  <Text style={[styles.kpiLabel, { color: colors.textTertiary }]}>SPENT TODAY</Text>
                  <Text style={[styles.kpiValue, { color: colors.textPrimary }]} numberOfLines={1}>
                    {dashboard.todayExpenseFormatted}
                  </Text>
                  <Text style={[styles.kpiMeta, { color: colors.textTertiary }]}>
                    Tap to view breakdown
                  </Text>
                </MVCard>
              </Pressable>

              <Pressable style={styles.flex1} onPress={() => router.push('/(tabs)/finance')}>
                <MVCard style={styles.kpiCard}>
                  <Text style={[styles.kpiLabel, { color: colors.textTertiary }]}>THIS MONTH</Text>
                  <Text style={[styles.kpiIncome, { color: colors.statusSuccess }]} numberOfLines={1}>
                    +{formatMinorToRupees(dashboard.finance.totalIncomeMinor)}
                  </Text>
                  <Text style={[styles.kpiExpense, { color: colors.statusDanger }]} numberOfLines={1}>
                    -{formatMinorToRupees(dashboard.finance.totalExpenseMinor)} spent
                  </Text>
                </MVCard>
              </Pressable>
            </View>

            {/* Outstanding Debt */}
            <Pressable onPress={() => router.push('/(tabs)/finance')}>
              <MVCard style={styles.debtCard}>
                <View style={styles.flex1}>
                  <Text style={[styles.kpiLabel, { color: colors.textTertiary }]}>
                    OUTSTANDING DEBT
                  </Text>
                  <Text style={[styles.debtValue, { color: colors.textPrimary }]}>
                    {formatMinorToRupees(dashboard.finance.totalOutstandingDebtMinor)}
                  </Text>
                  <Text style={[styles.kpiMeta, { color: colors.textTertiary }]}>
                    {dashboard.finance.activeDebtCount}{' '}
                    {dashboard.finance.activeDebtCount === 1 ? 'active debt' : 'active debts'}
                  </Text>
                </View>
                <MVBadge label="View ›" tone="brand" />
              </MVCard>
            </Pressable>

            {/* Today's Diary — Warm Verse AI Card */}
            <MVCard tone="ai" elevated={false} style={styles.diaryCard}>
              <View style={styles.diaryTop}>
                <View style={styles.diaryTitleRow}>
                  <VerseAvatar size={24} />
                  <Text style={[styles.diaryTitle, { color: colors.brandAiInk }]}>
                    Today&apos;s Diary
                  </Text>
                </View>
                <MVBadge
                  label={`${dashboard.todayJournalEntryCount} ${
                    dashboard.todayJournalEntryCount === 1 ? 'event' : 'events'
                  }`}
                  tone="ai"
                />
              </View>
              <Text style={[styles.diaryCopy, { color: colors.brandAiInk }]}>
                {dashboard.todaySummaryGenerated
                  ? 'Your grounded daily summary is ready to view or edit.'
                  : 'AI summary not generated yet. Zero tokens used until you tap Ask Verse AI.'}
              </Text>
              <View style={styles.diaryBtns}>
                <MVButton
                  label="+ Log Event"
                  variant="outline"
                  compact
                  onPress={() => router.push('/(tabs)/diary')}
                  style={styles.flex1}
                />
                <MVButton
                  label={dashboard.todaySummaryGenerated ? 'View Summary' : 'Ask Verse AI'}
                  variant="ai"
                  compact
                  onPress={() => router.push('/(tabs)/diary')}
                  style={styles.flex1}
                />
              </View>
            </MVCard>

            {/* Upcoming (30 days) */}
            <View style={styles.section}>
              <MVSectionLabel>UPCOMING (30 DAYS)</MVSectionLabel>
              {upcoming.length === 0 ? (
                <MVCard elevated={false} style={styles.actCard}>
                  <Text style={[styles.emptyLine, { color: colors.textTertiary }]}>
                    All clear! No overdue tasks or upcoming reminders.
                  </Text>
                </MVCard>
              ) : (
                <MVCard style={styles.listCard}>
                  {upcoming.map((item, idx) => {
                    const days = daysUntilDate(item.dueAt.slice(0, 10));
                    const isOver = item.overdue || days < 0;
                    return (
                      <React.Fragment key={`${item.sourceType}-${item.id}`}>
                        {idx > 0 ? (
                          <View style={[styles.divider, { backgroundColor: colors.bgSubtle }]} />
                        ) : null}
                        <Pressable
                          onPress={() => router.push('/tasks')}
                          style={styles.upRow}
                        >
                          <View
                            style={[
                              styles.upIconBox,
                              {
                                backgroundColor: isOver
                                  ? colors.bgDangerSoft
                                  : colors.bgBrandSoft,
                              },
                            ]}
                          >
                            {isOver ? (
                              <AlertCircle size={16} color={colors.statusDanger} />
                            ) : (
                              <Repeat size={16} color={colors.brandPrimary} />
                            )}
                          </View>
                          <View style={styles.flex1}>
                            <Text
                              style={[styles.upTitle, { color: colors.textPrimary }]}
                              numberOfLines={1}
                            >
                              {item.title}
                            </Text>
                            <Text style={[styles.upSub, { color: colors.textTertiary }]}>
                              {item.sourceType === 'TASK'
                                ? `Task · ${item.priority ?? 'MEDIUM'} priority`
                                : `Reminder · ${item.cadence ?? 'One-time'}`}
                            </Text>
                          </View>
                          <MVBadge
                            label={isOver ? `${Math.abs(days)}d ago` : days === 0 ? 'Today' : `${days}d left`}
                            tone={isOver ? 'danger' : 'brand'}
                          />
                        </Pressable>
                      </React.Fragment>
                    );
                  })}
                </MVCard>
              )}
            </View>

            {/* Recent Activity */}
            <View style={styles.section}>
              <MVSectionLabel>RECENT ACTIVITY</MVSectionLabel>
              <MVCard elevated={false} style={styles.actCard}>
                {dashboard.recentActivity.length === 0 ? (
                  <Text style={[styles.emptyLine, { color: colors.textTertiary }]}>
                    No activity recorded yet. Start by adding an expense or diary note.
                  </Text>
                ) : (
                  dashboard.recentActivity.slice(0, 4).map((entry) => (
                    <Text
                      key={entry.id}
                      style={[styles.actLine, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      •  {entry.source}: {entry.action} {entry.entityType} ·{' '}
                      {formatRelativeTime(entry.createdAt)}
                    </Text>
                  ))
                )}
              </MVCard>
            </View>
          </>
        ) : null}
      </ScrollView>

      {/* Sticky Quick Add Verse AI Bar pinned above bottom tab bar */}
      <View
        style={[
          styles.stickyQuickWrap,
          { backgroundColor: colors.bgCanvas, borderTopColor: colors.borderDefault },
        ]}
      >
        <Pressable
          onPress={() => router.push('/(tabs)/chat')}
          style={[
            styles.quickBar,
            { backgroundColor: colors.bgSurface, borderColor: colors.bgBrandBorder },
            shadows.card,
          ]}
        >
          <VerseAvatar size={26} />
          <Text style={[styles.quickText, { color: colors.textTertiary }]}>
            Tell Verse AI what happened...
          </Text>
          <View style={[styles.quickArrow, { backgroundColor: colors.brandAiStart }]}>
            <ChevronRight size={16} color="#FFFFFF" />
          </View>
        </Pressable>
      </View>

      {/* Global Search Sheet */}
      <MVSheetModal
        visible={searchOpen}
        title="Search MyVerse"
        onClose={() => setSearchOpen(false)}
      >
        <View style={styles.searchRow}>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search expenses, tasks, docs, diary..."
            placeholderTextColor={colors.textTertiary}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            style={[
              styles.searchInput,
              {
                backgroundColor: colors.bgSurface,
                borderColor: colors.borderStrong,
                color: colors.textPrimary,
              },
            ]}
          />
          <MVButton label="Go" compact loading={searchBusy} onPress={handleSearch} />
        </View>

        {searchResults ? (
          Object.entries(searchResults).every(([, arr]) => arr.length === 0) ? (
            <Text style={[styles.emptyLine, { color: colors.textTertiary }]}>
              No matching records found.
            </Text>
          ) : (
            Object.entries(searchResults).map(([domain, items]) =>
              items.length > 0 ? (
                <View key={domain} style={styles.searchGroup}>
                  <MVSectionLabel>{domain}</MVSectionLabel>
                  {items.map((item, idx) => {
                    const obj = item as Record<string, unknown>;
                    const title = String(obj.title ?? obj.name ?? obj.note ?? obj.content ?? 'Record');
                    return (
                      <MVCard key={idx} elevated={false} style={styles.searchItem}>
                        <Text style={[styles.upTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                          {title}
                        </Text>
                      </MVCard>
                    );
                  })}
                </View>
              ) : null
            )
          )
        ) : null}
      </MVSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  content: {
    paddingHorizontal: spacing.lg + 2,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: 14,
  },
  stickyQuickWrap: {
    paddingHorizontal: spacing.lg + 2,
    paddingTop: 8,
    paddingBottom: 10,
    borderTopWidth: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  dateSub: { fontFamily: fonts.bodyMedium, fontSize: 12, marginTop: 2 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: { color: '#FFFFFF', fontFamily: fonts.bodyBold, fontSize: 9.5 },
  centerState: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  stateText: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  errorTitle: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  kpiRow: { flexDirection: 'row', gap: 12 },
  kpiCard: { gap: 4, padding: 14 },
  kpiLabel: { fontFamily: fonts.bodySemiBold, fontSize: 10, letterSpacing: 0.6 },
  kpiValue: { fontFamily: fonts.displayBold, fontSize: 21, letterSpacing: -0.4 },
  kpiIncome: { fontFamily: fonts.displayBold, fontSize: 15.5 },
  kpiExpense: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
  kpiMeta: { fontFamily: fonts.bodyMedium, fontSize: 11 },
  debtCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
  },
  debtValue: { fontFamily: fonts.displayBold, fontSize: 20, letterSpacing: -0.4, marginTop: 2 },
  diaryCard: { gap: 10, padding: 15 },
  diaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  diaryTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diaryTitle: { fontFamily: fonts.displayBold, fontSize: 15 },
  diaryCopy: { fontFamily: fonts.bodyRegular, fontSize: 12.5, lineHeight: 18 },
  diaryBtns: { flexDirection: 'row', gap: 8 },
  section: { gap: 8 },
  listCard: { padding: 12, gap: 10 },
  upRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  upIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13.5 },
  upSub: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 1 },
  divider: { height: 1, width: '100%' },
  actCard: { padding: 13, gap: 6 },
  actLine: { fontFamily: fonts.bodyRegular, fontSize: 12.5, lineHeight: 17 },
  emptyLine: { fontFamily: fonts.bodyRegular, fontSize: 12.5 },
  quickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 10,
  },
  quickText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13 },
  quickArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
  },
  searchGroup: { gap: 6, marginTop: 6 },
  searchItem: { padding: 12 },
});
