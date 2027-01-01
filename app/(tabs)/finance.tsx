import { LinearGradient } from 'expo-linear-gradient';
import { Coffee, Plus, Repeat, Utensils } from 'lucide-react-native';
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
import { apiRequest, ApiError } from '@/lib/apiClient';
import {
  formatDateStepperLabel,
  formatMinorToRupees,
  formatTimeIst,
  getTodayDateString,
  parseRupeesToMinor,
  shiftDateString,
} from '@/lib/format';
import type {
  CategoryItem,
  DailyFinanceSummary,
  DebtItem,
  RecurringRuleItem,
  TransactionItem,
} from '@/lib/types';

type FinanceTab = 'today' | 'history' | 'debts' | 'recur';

export default function FinanceScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<FinanceTab>('today');
  const [date, setDate] = useState(getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [daily, setDaily] = useState<DailyFinanceSummary | null>(null);
  const [history, setHistory] = useState<TransactionItem[]>([]);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [totalDebtFormatted, setTotalDebtFormatted] = useState('₹0.00');
  const [rules, setRules] = useState<RecurringRuleItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [txType, setTxType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [amountText, setAmountText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [payDebt, setPayDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('');

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [dRes, hRes, debtRes, rRes, cRes] = await Promise.all([
          apiRequest<DailyFinanceSummary>(`/api/finance/daily-summary?date=${date}`),
          apiRequest<{ transactions: TransactionItem[] }>('/api/finance/transactions?limit=50'),
          apiRequest<{ debts: DebtItem[]; formattedTotalOutstanding?: string }>('/api/finance/debts'),
          apiRequest<{ rules: RecurringRuleItem[] }>('/api/finance/recurring'),
          apiRequest<{ categories: CategoryItem[] }>('/api/finance/categories'),
        ]);
        setDaily(dRes);
        setHistory(hRes.transactions);
        setDebts(debtRes.debts);
        setTotalDebtFormatted(debtRes.formattedTotalOutstanding ?? '₹0.00');
        setRules(rRes.rules);
        setCategories(cRes.categories);
      } catch (err) {
        Alert.alert('Finance Error', err instanceof ApiError ? err.message : 'Unable to load finance data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [date]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveTx = async () => {
    const amountMinor = parseRupeesToMinor(amountText);
    if (!amountMinor) {
      Alert.alert('Invalid amount', 'Enter a positive rupee amount (e.g. 450 or 149.50).');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/finance/transactions', {
        method: 'POST',
        body: JSON.stringify({
          type: txType,
          amountMinor,
          categoryId: categoryId ?? undefined,
          note: noteText.trim() || undefined,
          occurredAt: `${date}T12:00:00+05:30`,
        }),
      });
      setAddOpen(false);
      setAmountText('');
      setNoteText('');
      await loadData(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayDebt = async () => {
    if (!payDebt) return;
    const amountMinor = parseRupeesToMinor(payAmount);
    if (!amountMinor) {
      Alert.alert('Invalid amount', 'Enter a valid payment amount.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/finance/debts/pay', {
        method: 'POST',
        body: JSON.stringify({ debtId: payDebt.id, amountMinor }),
      });
      setPayDebt(null);
      setPayAmount('');
      await loadData(true);
    } catch (err) {
      Alert.alert('Payment failed', err instanceof ApiError ? err.message : 'Check amount.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceRule = async (id: string) => {
    try {
      await apiRequest(`/api/finance/recurring/${id}/advance`, { method: 'POST' });
      await loadData(true);
    } catch (err) {
      Alert.alert('Update failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const totalMinorBig = BigInt(daily?.totalExpenseMinor ?? '0');
  const firstActiveDebt = debts.find((d) => d.status === 'ACTIVE');
  const filteredCats = categories.filter((c) => c.kind === txType);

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
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Finance</Text>
          <MVButton
            label="+ Add"
            compact
            onPress={() => setAddOpen(true)}
            leftIcon={<Plus size={14} color="#FFFFFF" />}
          />
        </View>

        <MVSegmentedControl<FinanceTab>
          items={[
            { key: 'today', label: 'Today' },
            { key: 'history', label: 'History' },
            { key: 'debts', label: 'Debts' },
            { key: 'recur', label: 'Recur' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
          </View>
        ) : tab === 'today' ? (
          <>
            <MVDateStepper
              label={formatDateStepperLabel(date)}
              onPrev={() => setDate((d) => shiftDateString(d, -1))}
              onNext={() => setDate((d) => shiftDateString(d, 1))}
            />

            {/* Botanical-Teal Hero Card — matches Figma 04-finance.png */}
            <LinearGradient
              colors={[colors.brandHeroStart, colors.brandHeroEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.heroCard, shadows.card]}
            >
              <Text style={styles.heroLabel}>TOTAL SPENT TODAY</Text>
              <Text style={styles.heroValue}>{daily?.formattedTotalExpense ?? '₹0.00'}</Text>
              <Text style={styles.heroMeta}>
                Income: {formatMinorToRupees(daily?.totalIncomeMinor ?? '0')}  •  {daily?.expenseCount ?? 0}{' '}
                {daily?.expenseCount === 1 ? 'expense' : 'expenses'} logged
              </Text>
            </LinearGradient>

            {/* Category Breakdown */}
            {daily && (daily.breakdown?.length ?? 0) > 0 ? (
              <MVCard style={styles.cardGap}>
                <MVSectionLabel>CATEGORY BREAKDOWN</MVSectionLabel>
                {(daily.breakdown ?? []).map((cat, idx) => {
                  const pct =
                    totalMinorBig > 0n
                      ? Math.min(100, Math.round((Number(cat.totalMinor) / Number(totalMinorBig)) * 100))
                      : 0;
                  return (
                    <View key={cat.categoryName} style={styles.barGroup}>
                      <View style={styles.barTop}>
                        <Text style={[styles.barName, { color: colors.textPrimary }]}>
                          {cat.categoryName}
                        </Text>
                        <Text style={[styles.barAmt, { color: colors.textPrimary }]}>
                          {cat.formattedTotal} ({pct}%)
                        </Text>
                      </View>
                      <View style={[styles.barTrack, { backgroundColor: colors.bgSubtle }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: idx % 2 === 0 ? colors.brandPrimary : colors.brandAiStart,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </MVCard>
            ) : null}

            {/* Daily Expenses List */}
            {daily && (daily.expenses?.length ?? 0) > 0 ? (
              <MVCard style={styles.cardGap}>
                <MVSectionLabel>EXPENSES ON THIS DAY</MVSectionLabel>
                {(daily.expenses ?? []).map((tx, idx) => (
                  <React.Fragment key={tx.id}>
                    {idx > 0 ? <View style={[styles.divider, { backgroundColor: colors.bgSubtle }]} /> : null}
                    <View style={styles.txRow}>
                      <View
                        style={[
                          styles.txIcon,
                          { backgroundColor: idx % 2 === 0 ? colors.bgBrandSoft : colors.bgAiSoft },
                        ]}
                      >
                        {idx % 2 === 0 ? (
                          <Utensils size={16} color={colors.brandPrimary} />
                        ) : (
                          <Coffee size={16} color={colors.brandAi} />
                        )}
                      </View>
                      <View style={styles.flex1}>
                        <Text style={[styles.txTitle, { color: colors.textPrimary }]}>
                          {tx.note || tx.categoryName || 'Expense'}
                        </Text>
                        <Text style={[styles.txSub, { color: colors.textTertiary }]}>
                          {tx.categoryName ?? 'Uncategorized'} · {formatTimeIst(tx.occurredAt)} IST
                        </Text>
                      </View>
                      <Text style={[styles.txAmt, { color: colors.statusDanger }]}>
                        -{tx.formattedAmount}
                      </Text>
                    </View>
                  </React.Fragment>
                ))}
              </MVCard>
            ) : (
              <MVEmptyState
                title="No expenses logged on this date"
                subtitle="Tap + Add to log an expense or tell Verse AI what you spent."
                actionLabel="Add Expense"
                onAction={() => setAddOpen(true)}
              />
            )}

            {/* Active Debt preview */}
            {firstActiveDebt ? (
              <MVCard style={styles.debtPreview}>
                <View style={styles.flex1}>
                  <Text style={[styles.debtLabel, { color: colors.textTertiary }]}>
                    ACTIVE DEBT · {firstActiveDebt.title.toUpperCase()}
                  </Text>
                  <Text style={[styles.debtRemain, { color: colors.textPrimary }]}>
                    {firstActiveDebt.formattedRemaining} remaining
                  </Text>
                </View>
                <MVButton
                  label="Pay"
                  variant="soft"
                  compact
                  onPress={() => setPayDebt(firstActiveDebt)}
                />
              </MVCard>
            ) : null}
          </>
        ) : tab === 'history' ? (
          history.length === 0 ? (
            <MVEmptyState
              title="No transactions yet"
              subtitle="Log your first income or expense to build your ledger."
              actionLabel="+ Add"
              onAction={() => setAddOpen(true)}
            />
          ) : (
            <MVCard style={styles.cardGap}>
              <MVSectionLabel>RECENT TRANSACTIONS</MVSectionLabel>
              {history.map((tx, idx) => (
                <React.Fragment key={tx.id}>
                  {idx > 0 ? <View style={[styles.divider, { backgroundColor: colors.bgSubtle }]} /> : null}
                  <View style={styles.txRow}>
                    <View style={styles.flex1}>
                      <Text style={[styles.txTitle, { color: colors.textPrimary }]}>
                        {tx.note || tx.categoryName || tx.type}
                      </Text>
                      <Text style={[styles.txSub, { color: colors.textTertiary }]}>
                        {tx.occurredAt.slice(0, 10)} · {tx.categoryName ?? tx.type}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.txAmt,
                        { color: tx.type === 'INCOME' ? colors.statusSuccess : colors.statusDanger },
                      ]}
                    >
                      {tx.type === 'INCOME' ? '+' : '-'}
                      {tx.formattedAmount}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </MVCard>
          )
        ) : tab === 'debts' ? (
          <>
            <MVCard tone="brand" elevated={false} style={styles.debtTotal}>
              <Text style={[styles.debtLabel, { color: colors.brandPrimary }]}>
                OUTSTANDING TOTAL
              </Text>
              <Text style={[styles.heroValueDark, { color: colors.textPrimary }]}>
                {totalDebtFormatted}
              </Text>
            </MVCard>
            {debts.length === 0 ? (
              <MVEmptyState title="Debt-free!" subtitle="No active debts recorded right now." />
            ) : (
              debts.map((debt) => (
                <MVCard key={debt.id} style={styles.debtPreview}>
                  <View style={styles.flex1}>
                    <Text style={[styles.txTitle, { color: colors.textPrimary }]}>{debt.title}</Text>
                    <Text style={[styles.txSub, { color: colors.textTertiary }]}>
                      {debt.formattedRemaining} · {debt.status}
                    </Text>
                  </View>
                  {debt.status === 'ACTIVE' ? (
                    <MVButton label="Pay" variant="soft" compact onPress={() => setPayDebt(debt)} />
                  ) : (
                    <MVBadge label="PAID" tone="success" />
                  )}
                </MVCard>
              ))
            )}
          </>
        ) : rules.length === 0 ? (
          <MVEmptyState
            title="No recurring rules"
            subtitle="Add monthly salary, rent, or EMIs from the backend or Verse AI."
          />
        ) : (
          rules.map((rule) => (
            <MVCard key={rule.id} style={styles.debtPreview}>
              <View style={[styles.txIcon, { backgroundColor: colors.bgBrandSoft }]}>
                <Repeat size={16} color={colors.brandPrimary} />
              </View>
              <View style={styles.flex1}>
                <Text style={[styles.txTitle, { color: colors.textPrimary }]}>{rule.title}</Text>
                <Text style={[styles.txSub, { color: colors.textTertiary }]}>
                  {rule.formattedAmount} · {rule.cadence} · Next {rule.nextDueDate}
                </Text>
              </View>
              <MVButton
                label="Mark Paid"
                variant="soft"
                compact
                onPress={() => handleAdvanceRule(rule.id)}
              />
            </MVCard>
          ))
        )}
      </ScrollView>

      {/* Add Transaction Modal */}
      <MVSheetModal visible={addOpen} title="Add Transaction" onClose={() => setAddOpen(false)}>
        <MVSegmentedControl<'EXPENSE' | 'INCOME'>
          items={[
            { key: 'EXPENSE', label: 'Expense' },
            { key: 'INCOME', label: 'Income' },
          ]}
          value={txType}
          onChange={setTxType}
        />
        <TextInput
          value={amountText}
          onChangeText={setAmountText}
          placeholder="Amount in ₹ (e.g. 450.50)"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <View style={styles.chipWrap}>
          {['50', '100', '250', '500'].map((preset) => (
            <Pressable
              key={preset}
              onPress={() => setAmountText(preset)}
              style={[styles.presetChip, { backgroundColor: colors.bgSubtle, borderColor: colors.borderDefault }]}
            >
              <Text style={[styles.presetText, { color: colors.textPrimary }]}>₹{preset}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={noteText}
          onChangeText={setNoteText}
          placeholder="Note (e.g. Lunch, Salary)"
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {filteredCats.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategoryId(active ? null : cat.id)}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active ? colors.brandPrimary : colors.bgSurface,
                    borderColor: active ? colors.brandPrimary : colors.borderDefault,
                  },
                ]}
              >
                <Text style={[styles.presetText, { color: active ? '#FFFFFF' : colors.textPrimary }]}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <MVButton label="Save Entry" loading={submitting} onPress={handleSaveTx} />
      </MVSheetModal>

      {/* Pay Debt Modal */}
      <MVSheetModal
        visible={payDebt !== null}
        title={payDebt ? `Pay ${payDebt.title}` : 'Pay Debt'}
        onClose={() => setPayDebt(null)}
      >
        <Text style={[styles.txSub, { color: colors.textSecondary }]}>
          Remaining balance: {payDebt?.formattedRemaining}
        </Text>
        <TextInput
          value={payAmount}
          onChangeText={setPayAmount}
          placeholder="Payment amount in ₹"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <MVButton label="Record Payment" loading={submitting} onPress={handlePayDebt} />
      </MVSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  content: { paddingHorizontal: spacing.lg + 2, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: 13 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: fonts.displayExtraBold, fontSize: 24, letterSpacing: -0.5 },
  center: { paddingVertical: 60, alignItems: 'center' },
  heroCard: { borderRadius: 18, padding: 20, gap: 5 },
  heroLabel: { fontFamily: fonts.bodySemiBold, fontSize: 10.5, letterSpacing: 0.8, color: '#CCFBF1' },
  heroValue: { fontFamily: fonts.displayExtraBold, fontSize: 30, color: '#FFFFFF', letterSpacing: -0.6 },
  heroValueDark: { fontFamily: fonts.displayExtraBold, fontSize: 26, letterSpacing: -0.5 },
  heroMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: '#E6F7F5', marginTop: 2 },
  cardGap: { gap: 11 },
  barGroup: { gap: 5 },
  barTop: { flexDirection: 'row', justifyContent: 'space-between' },
  barName: { fontFamily: fonts.bodySemiBold, fontSize: 12.5 },
  barAmt: { fontFamily: fonts.bodySemiBold, fontSize: 12.5 },
  barTrack: { height: 7, borderRadius: radius.pill, overflow: 'hidden' },
  barFill: { height: 7, borderRadius: radius.pill },
  divider: { height: 1, width: '100%' },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  txIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  txTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13.5 },
  txSub: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 1 },
  txAmt: { fontFamily: fonts.displayBold, fontSize: 13.5 },
  debtPreview: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  debtTotal: { gap: 4, padding: 16 },
  debtLabel: { fontFamily: fonts.bodySemiBold, fontSize: 10, letterSpacing: 0.6 },
  debtRemain: { fontFamily: fonts.bodySemiBold, fontSize: 13.5, marginTop: 2 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  chipWrap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chipRow: { gap: 8 },
  presetChip: { borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  presetText: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
});
