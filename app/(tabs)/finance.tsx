import { LinearGradient } from 'expo-linear-gradient';
import { Coffee, Pencil, Plus, Repeat, Trash2, Utensils } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

function minorToInputString(minor: string): string {
  const num = Number(minor);
  if (!Number.isFinite(num)) return '';
  return num % 100 === 0 ? String(num / 100) : (num / 100).toFixed(2);
}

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

  // Transaction add/edit modal
  const [addOpen, setAddOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [txType, setTxType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [amountText, setAmountText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [txDate, setTxDate] = useState(date);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Add Debt modal
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [debtTitle, setDebtTitle] = useState('');
  const [debtLender, setDebtLender] = useState('');
  const [debtPrincipal, setDebtPrincipal] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');

  // Pay Debt modal
  const [payDebt, setPayDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('');

  // Add Recurring Rule modal
  const [recurModalOpen, setRecurModalOpen] = useState(false);
  const [recurTitle, setRecurTitle] = useState('');
  const [recurType, setRecurType] = useState<'EXPENSE' | 'INCOME' | 'DEBT_PAYMENT'>('EXPENSE');
  const [recurAmount, setRecurAmount] = useState('');
  const [recurCadence, setRecurCadence] = useState<'MONTHLY' | 'WEEKLY' | 'YEARLY'>('MONTHLY');
  const [recurNextDue, setRecurNextDue] = useState(getTodayDateString());

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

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

  const openAddTx = () => {
    setEditingTx(null);
    setTxType('EXPENSE');
    setAmountText('');
    setNoteText('');
    setTxDate(date);
    setCategoryId(null);
    setAddOpen(true);
  };

  const openEditTx = (tx: TransactionItem) => {
    setEditingTx(tx);
    setTxType(tx.type === 'INCOME' ? 'INCOME' : 'EXPENSE');
    setAmountText(minorToInputString(tx.amountMinor));
    setNoteText(tx.note ?? '');
    setTxDate(tx.localDate ?? tx.occurredAt.slice(0, 10));
    setCategoryId(tx.categoryId);
    setAddOpen(true);
  };

  const handleHeaderAdd = () => {
    if (tab === 'debts') {
      setDebtTitle('');
      setDebtLender('');
      setDebtPrincipal('');
      setDebtDueDate('');
      setDebtModalOpen(true);
    } else if (tab === 'recur') {
      setRecurTitle('');
      setRecurType('EXPENSE');
      setRecurAmount('');
      setRecurCadence('MONTHLY');
      setRecurNextDue(getTodayDateString());
      setRecurModalOpen(true);
    } else {
      openAddTx();
    }
  };

  const handleSaveTx = async () => {
    const amountMinor = parseRupeesToMinor(amountText);
    if (!amountMinor) {
      Alert.alert('Invalid amount', 'Enter a positive rupee amount (e.g. 450 or 149.50).');
      return;
    }
    setSubmitting(true);
    try {
      if (editingTx) {
        await apiRequest(`/api/finance/transactions/${editingTx.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            type: editingTx.type === 'DEBT_PAYMENT' ? 'DEBT_PAYMENT' : txType,
            amountMinor,
            currency: 'INR',
            categoryId: categoryId ?? null,
            note: noteText.trim() || null,
            occurredAt: `${txDate || date}T12:00:00+05:30`,
          }),
        });
      } else {
        await apiRequest('/api/finance/transactions', {
          method: 'POST',
          body: JSON.stringify({
            type: txType,
            amountMinor,
            currency: 'INR',
            categoryId: categoryId ?? undefined,
            note: noteText.trim() || undefined,
            occurredAt: `${txDate || date}T12:00:00+05:30`,
          }),
        });
      }
      setAddOpen(false);
      setEditingTx(null);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTx = (tx: TransactionItem) => {
    Alert.alert(
      'Archive Transaction',
      `Remove "${tx.note || tx.categoryName || tx.formattedAmount}" (${tx.formattedAmount})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest(`/api/finance/transactions/${tx.id}`, { method: 'DELETE' });
              await loadData(true);
            } catch (err) {
              Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
            }
          },
        },
      ]
    );
  };

  const handleCreateDebt = async () => {
    const principalMinor = parseRupeesToMinor(debtPrincipal);
    if (!debtTitle.trim() || !principalMinor) {
      Alert.alert('Missing details', 'Enter a title and principal amount in ₹.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/finance/debts', {
        method: 'POST',
        body: JSON.stringify({
          title: debtTitle.trim(),
          lender: debtLender.trim() || undefined,
          principalMinor,
          currency: 'INR',
          dueDate: debtDueDate.trim() || undefined,
        }),
      });
      setDebtModalOpen(false);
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
        body: JSON.stringify({ debtId: payDebt.id, amountMinor, currency: 'INR' }),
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

  const handleCreateRecur = async () => {
    const amountMinor = parseRupeesToMinor(recurAmount);
    if (!recurTitle.trim() || !amountMinor || !/^\d{4}-\d{2}-\d{2}$/.test(recurNextDue.trim())) {
      Alert.alert('Missing details', 'Enter title, amount in ₹, and next due date (YYYY-MM-DD).');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/finance/recurring', {
        method: 'POST',
        body: JSON.stringify({
          title: recurTitle.trim(),
          type: recurType,
          amountMinor,
          currency: 'INR',
          cadence: recurCadence,
          nextDueDate: recurNextDue.trim(),
        }),
      });
      setRecurModalOpen(false);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Try again.');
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

  const resolveCategoryLabel = (tx: TransactionItem) =>
    tx.categoryName ?? (tx.categoryId ? catMap.get(tx.categoryId) : null) ?? 'Uncategorized';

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
            label="Add"
            compact
            onPress={handleHeaderAdd}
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
                          {tx.note || resolveCategoryLabel(tx)}
                        </Text>
                        <Text style={[styles.txSub, { color: colors.textTertiary }]}>
                          {resolveCategoryLabel(tx)} · {formatTimeIst(tx.occurredAt)} IST
                        </Text>
                      </View>
                      <View style={styles.txRight}>
                        <Text style={[styles.txAmt, { color: colors.statusDanger }]}>
                          -{tx.formattedAmount}
                        </Text>
                        <View style={styles.rowActions}>
                          <Pressable
                            hitSlop={8}
                            onPress={() => openEditTx(tx)}
                            accessibilityLabel="Edit expense"
                            style={[styles.miniBtn, { backgroundColor: colors.bgSubtle }]}
                          >
                            <Pencil size={13} color={colors.textSecondary} />
                          </Pressable>
                          <Pressable
                            hitSlop={8}
                            onPress={() => handleDeleteTx(tx)}
                            accessibilityLabel="Delete expense"
                            style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                          >
                            <Trash2 size={13} color={colors.statusDanger} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </React.Fragment>
                ))}
              </MVCard>
            ) : (
              <MVEmptyState
                title="No expenses logged on this date"
                subtitle="Tap Add to log an expense or tell Verse AI what you spent."
                actionLabel="Add Expense"
                onAction={openAddTx}
              />
            )}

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
              actionLabel="Add Entry"
              onAction={openAddTx}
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
                        {tx.note || resolveCategoryLabel(tx)}
                      </Text>
                      <Text style={[styles.txSub, { color: colors.textTertiary }]}>
                        {tx.localDate ?? tx.occurredAt.slice(0, 10)} · {resolveCategoryLabel(tx)}
                      </Text>
                    </View>
                    <View style={styles.txRight}>
                      <Text
                        style={[
                          styles.txAmt,
                          { color: tx.type === 'INCOME' ? colors.statusSuccess : colors.statusDanger },
                        ]}
                      >
                        {tx.type === 'INCOME' ? '+' : '-'}
                        {tx.formattedAmount}
                      </Text>
                      <View style={styles.rowActions}>
                        <Pressable
                          hitSlop={8}
                          onPress={() => openEditTx(tx)}
                          accessibilityLabel="Edit transaction"
                          style={[styles.miniBtn, { backgroundColor: colors.bgSubtle }]}
                        >
                          <Pencil size={13} color={colors.textSecondary} />
                        </Pressable>
                        <Pressable
                          hitSlop={8}
                          onPress={() => handleDeleteTx(tx)}
                          accessibilityLabel="Delete transaction"
                          style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                        >
                          <Trash2 size={13} color={colors.statusDanger} />
                        </Pressable>
                      </View>
                    </View>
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
              <MVEmptyState
                title="Debt-free!"
                subtitle="No active debts recorded right now."
                actionLabel="Add Debt"
                onAction={handleHeaderAdd}
              />
            ) : (
              debts.map((debt) => (
                <MVCard key={debt.id} style={styles.debtPreview}>
                  <View style={styles.flex1}>
                    <Text style={[styles.txTitle, { color: colors.textPrimary }]}>{debt.title}</Text>
                    <Text style={[styles.txSub, { color: colors.textTertiary }]}>
                      {debt.formattedRemaining} · {debt.lender ? `${debt.lender} · ` : ''}{debt.status}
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
            subtitle="Add monthly salary, rent, or EMIs to track them automatically."
            actionLabel="Add Rule"
            onAction={handleHeaderAdd}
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

      {/* Add / Edit Transaction Modal */}
      <MVSheetModal
        visible={addOpen}
        title={editingTx ? 'Edit Transaction' : 'Add Transaction'}
        onClose={() => {
          setAddOpen(false);
          setEditingTx(null);
        }}
      >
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
        <TextInput
          value={txDate}
          onChangeText={setTxDate}
          placeholder="Date YYYY-MM-DD"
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
        <MVButton label={editingTx ? 'Update Entry' : 'Save Entry'} loading={submitting} onPress={handleSaveTx} />
      </MVSheetModal>

      {/* Add Debt Modal */}
      <MVSheetModal visible={debtModalOpen} title="Add Debt" onClose={() => setDebtModalOpen(false)}>
        <TextInput
          value={debtTitle}
          onChangeText={setDebtTitle}
          placeholder="Debt title (e.g. Bike Loan)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={debtLender}
          onChangeText={setDebtLender}
          placeholder="Lender (optional)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={debtPrincipal}
          onChangeText={setDebtPrincipal}
          placeholder="Principal amount in ₹"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={debtDueDate}
          onChangeText={setDebtDueDate}
          placeholder="Due date YYYY-MM-DD (optional)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <MVButton label="Save Debt" loading={submitting} onPress={handleCreateDebt} />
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

      {/* Add Recurring Rule Modal */}
      <MVSheetModal
        visible={recurModalOpen}
        title="Add Recurring Rule"
        onClose={() => setRecurModalOpen(false)}
      >
        <MVSegmentedControl<'EXPENSE' | 'INCOME' | 'DEBT_PAYMENT'>
          items={[
            { key: 'EXPENSE', label: 'Expense' },
            { key: 'INCOME', label: 'Income' },
            { key: 'DEBT_PAYMENT', label: 'EMI' },
          ]}
          value={recurType}
          onChange={setRecurType}
        />
        <TextInput
          value={recurTitle}
          onChangeText={setRecurTitle}
          placeholder="Title (e.g. Monthly Rent, Salary)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={recurAmount}
          onChangeText={setRecurAmount}
          placeholder="Amount in ₹"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <MVSegmentedControl<'MONTHLY' | 'WEEKLY' | 'YEARLY'>
          items={[
            { key: 'WEEKLY', label: 'Weekly' },
            { key: 'MONTHLY', label: 'Monthly' },
            { key: 'YEARLY', label: 'Yearly' },
          ]}
          value={recurCadence}
          onChange={setRecurCadence}
        />
        <TextInput
          value={recurNextDue}
          onChangeText={setRecurNextDue}
          placeholder="Next due date YYYY-MM-DD"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <MVButton label="Save Rule" loading={submitting} onPress={handleCreateRecur} />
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
  txRight: { alignItems: 'flex-end', gap: 5 },
  txAmt: { fontFamily: fonts.displayBold, fontSize: 13.5 },
  rowActions: { flexDirection: 'row', gap: 6 },
  miniBtn: { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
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
