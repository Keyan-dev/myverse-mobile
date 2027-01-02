import { AlertCircle, Pencil, Plus, ShieldCheck, Trash2, Wrench } from 'lucide-react-native';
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
import {
  daysUntilDate,
  formatMinorToRupees,
  getTodayDateString,
  parseRupeesToMinor,
} from '@/lib/format';
import type { AssetItem, InsurancePolicyItem, MaintenanceLogItem } from '@/lib/types';

type SubTab = 'assets' | 'insurance' | 'renewals';

function minorToInputString(minor: string | null | undefined): string {
  if (!minor) return '';
  const num = Number(minor);
  if (!Number.isFinite(num)) return '';
  return num % 100 === 0 ? String(num / 100) : (num / 100).toFixed(2);
}

export default function AssetsScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<SubTab>('assets');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [policies, setPolicies] = useState<InsurancePolicyItem[]>([]);
  const [renewals, setRenewals] = useState<InsurancePolicyItem[]>([]);

  // Add / Edit Asset modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [assetName, setAssetName] = useState('');
  const [assetCat, setAssetCat] = useState('vehicle');
  const [assetCost, setAssetCost] = useState('');
  const [assetDate, setAssetDate] = useState('');
  const [assetIdCode, setAssetIdCode] = useState('');

  // Add / Edit Policy modal
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<InsurancePolicyItem | null>(null);
  const [polTitle, setPolTitle] = useState('');
  const [polType, setPolType] = useState('health');
  const [polInsurer, setPolInsurer] = useState('');
  const [polNumber, setPolNumber] = useState('');
  const [polPremium, setPolPremium] = useState('');
  const [polRenewal, setPolRenewal] = useState(getTodayDateString());

  // Log Service modal
  const [svcAsset, setSvcAsset] = useState<AssetItem | null>(null);
  const [svcDesc, setSvcDesc] = useState('');
  const [svcCost, setSvcCost] = useState('');
  const [saving, setSaving] = useState(false);

  // View Logs modal
  const [logsAsset, setLogsAsset] = useState<AssetItem | null>(null);
  const [logs, setLogs] = useState<MaintenanceLogItem[]>([]);
  const [logsTotal, setLogsTotal] = useState('₹0.00');

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [aRes, pRes, rRes] = await Promise.all([
        apiRequest<{ assets: AssetItem[] }>('/api/assets'),
        apiRequest<{ policies: InsurancePolicyItem[] }>('/api/insurance'),
        apiRequest<{ policies: InsurancePolicyItem[] }>(
          '/api/insurance/upcoming-renewals?days=60&includeOverdue=true'
        ),
      ]);
      setAssets(aRes.assets);
      setPolicies(pRes.policies);
      setRenewals(rRes.policies);
    } catch (err) {
      Alert.alert('Load failed', err instanceof ApiError ? err.message : 'Unable to load assets.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAddAsset = () => {
    setEditingAsset(null);
    setAssetName('');
    setAssetCat('vehicle');
    setAssetCost('');
    setAssetDate('');
    setAssetIdCode('');
    setAssetModalOpen(true);
  };

  const openEditAsset = (asset: AssetItem) => {
    setEditingAsset(asset);
    setAssetName(asset.name);
    setAssetCat(asset.category);
    setAssetCost(minorToInputString(asset.purchaseCostMinor));
    setAssetDate(asset.purchaseDate ?? '');
    setAssetIdCode(asset.identifier ?? '');
    setAssetModalOpen(true);
  };

  const openAddPolicy = () => {
    setEditingPolicy(null);
    setPolTitle('');
    setPolType('health');
    setPolInsurer('');
    setPolNumber('');
    setPolPremium('');
    setPolRenewal(getTodayDateString());
    setPolicyModalOpen(true);
  };

  const openEditPolicy = (pol: InsurancePolicyItem) => {
    setEditingPolicy(pol);
    setPolTitle(pol.title);
    setPolType(pol.policyType ?? 'health');
    setPolInsurer(pol.insurer ?? '');
    setPolNumber(pol.policyNumber ?? '');
    setPolPremium(minorToInputString(pol.premiumMinor));
    setPolRenewal(pol.renewalDate);
    setPolicyModalOpen(true);
  };

  const handleHeaderAdd = () => {
    if (tab === 'assets') openAddAsset();
    else openAddPolicy();
  };

  const handleSaveAsset = async () => {
    if (!assetName.trim() || !assetCat.trim()) {
      Alert.alert('Missing details', 'Enter asset name and category.');
      return;
    }
    const costMinor = assetCost.trim() ? parseRupeesToMinor(assetCost) : undefined;
    setSaving(true);
    try {
      const body = {
        name: assetName.trim(),
        category: assetCat.trim().toLowerCase(),
        purchaseCostMinor: costMinor || undefined,
        purchaseDate: assetDate.trim() || undefined,
        identifier: assetIdCode.trim() || undefined,
        currency: 'INR',
      };
      if (editingAsset) {
        await apiRequest(`/api/assets/${editingAsset.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      } else {
        await apiRequest('/api/assets', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      setAssetModalOpen(false);
      setEditingAsset(null);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAsset = (asset: AssetItem) => {
    Alert.alert('Archive Asset', `Remove "${asset.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/api/assets/${asset.id}`, { method: 'DELETE' });
            await loadData(true);
          } catch (err) {
            Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
          }
        },
      },
    ]);
  };

  const handleSavePolicy = async () => {
    if (!polTitle.trim() || !polInsurer.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(polRenewal.trim())) {
      Alert.alert('Missing details', 'Enter title, insurer, and renewal date (YYYY-MM-DD).');
      return;
    }
    const premiumMinor = polPremium.trim() ? parseRupeesToMinor(polPremium) : undefined;
    setSaving(true);
    try {
      await apiRequest('/api/insurance', {
        method: 'POST',
        body: JSON.stringify({
          id: editingPolicy?.id,
          title: polTitle.trim(),
          policyType: polType.trim().toLowerCase() || 'general',
          insurer: polInsurer.trim(),
          policyNumber: polNumber.trim() || undefined,
          premiumMinor: premiumMinor || undefined,
          renewalDate: polRenewal.trim(),
          currency: 'INR',
        }),
      });
      setPolicyModalOpen(false);
      setEditingPolicy(null);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePolicy = (pol: InsurancePolicyItem) => {
    Alert.alert('Archive Policy', `Remove "${pol.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/api/insurance/${pol.id}`, { method: 'DELETE' });
            await loadData(true);
          } catch (err) {
            Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
          }
        },
      },
    ]);
  };

  const handleOpenLogs = async (asset: AssetItem) => {
    setLogsAsset(asset);
    try {
      const res = await apiRequest<{ logs: MaintenanceLogItem[]; formattedTotalMaintenance: string }>(
        `/api/assets/${asset.id}/maintenance`
      );
      setLogs(res.logs);
      setLogsTotal(res.formattedTotalMaintenance);
    } catch {
      setLogs([]);
    }
  };

  const handleLogService = async () => {
    if (!svcAsset || !svcDesc.trim()) return;
    const costMinor = parseRupeesToMinor(svcCost);
    if (!costMinor) {
      Alert.alert('Invalid amount', 'Enter service cost in ₹.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest(`/api/assets/${svcAsset.id}/maintenance`, {
        method: 'POST',
        body: JSON.stringify({
          servicedAt: getTodayDateString(),
          title: svcDesc.trim(),
          costMinor,
          currency: 'INR',
        }),
      });
      setSvcAsset(null);
      setSvcDesc('');
      setSvcCost('');
      await loadData(true);
    } catch (err) {
      Alert.alert('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateReminder = async (policy: InsurancePolicyItem) => {
    try {
      await apiRequest('/api/reminders', {
        method: 'POST',
        body: JSON.stringify({
          title: `Renew ${policy.title}`,
          cadence: 'YEARLY',
          dueAt: `${policy.renewalDate}T09:00:00+05:30`,
          linkedType: 'INSURANCE_POLICY',
          linkedId: policy.id,
        }),
      });
      Alert.alert('Reminder created', `Linked yearly reminder added for ${policy.title}.`);
    } catch (err) {
      Alert.alert('Failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <MVNavHeader
        title="Assets & Insurance"
        right={
          <MVButton
            label="Add"
            compact
            onPress={handleHeaderAdd}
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
          {assets.length} assets · {policies.length} active policies
        </Text>

        <MVSegmentedControl<SubTab>
          items={[
            { key: 'assets', label: 'Assets' },
            { key: 'insurance', label: 'Insurance' },
            { key: 'renewals', label: 'Renewals' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
          </View>
        ) : tab === 'assets' ? (
          <>
            {assets.length === 0 ? (
              <MVEmptyState
                title="No assets registered"
                subtitle="Track vehicles, laptops, warranties, and exact service spend."
                actionLabel="Add Asset"
                onAction={openAddAsset}
              />
            ) : (
              assets.map((asset) => (
                <MVCard key={asset.id} style={styles.assetCard}>
                  <View style={styles.rowTop}>
                    <View style={styles.flex1}>
                      <Text style={[styles.assetTitle, { color: colors.textPrimary }]}>{asset.name}</Text>
                      <Text style={[styles.subText, { color: colors.textTertiary }]}>
                        {asset.identifier || asset.purchaseDate || 'Tracked item'}
                      </Text>
                    </View>
                    <View style={styles.rowActions}>
                      <MVBadge label={asset.category} tone="brand" />
                      <Pressable
                        hitSlop={8}
                        onPress={() => openEditAsset(asset)}
                        accessibilityLabel="Edit asset"
                        style={[styles.miniBtn, { backgroundColor: colors.bgSubtle }]}
                      >
                        <Pencil size={13} color={colors.textSecondary} />
                      </Pressable>
                      <Pressable
                        hitSlop={8}
                        onPress={() => handleDeleteAsset(asset)}
                        accessibilityLabel="Delete asset"
                        style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                      >
                        <Trash2 size={13} color={colors.statusDanger} />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.statRow}>
                    <View style={[styles.statTile, { backgroundColor: colors.bgSubtle }]}>
                      <Text style={[styles.tileLbl, { color: colors.textTertiary }]}>PURCHASE COST</Text>
                      <Text style={[styles.tileVal, { color: colors.textPrimary }]}>
                        {asset.purchaseCostMinor ? formatMinorToRupees(asset.purchaseCostMinor) : '—'}
                      </Text>
                    </View>
                    <View style={[styles.statTile, { backgroundColor: colors.bgAiSoft }]}>
                      <Text style={[styles.tileLbl, { color: colors.textTertiary }]}>MAINT. TOTAL</Text>
                      <Text style={[styles.tileVal, { color: colors.textPrimary }]}>
                        {asset.formattedTotalMaintenance ?? '₹0.00'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.btnRow}>
                    <MVButton
                      label="Log Service"
                      compact
                      leftIcon={<Wrench size={13} color="#FFFFFF" />}
                      onPress={() => setSvcAsset(asset)}
                      style={styles.flex1}
                    />
                    <MVButton
                      label="View Logs ›"
                      variant="outline"
                      compact
                      onPress={() => handleOpenLogs(asset)}
                      style={styles.flex1}
                    />
                  </View>
                </MVCard>
              ))
            )}

            {renewals.length > 0 ? (
              <View style={styles.section}>
                <MVSectionLabel>UPCOMING RENEWALS (60 DAYS)</MVSectionLabel>
                {renewals.map((pol) => {
                  const days = daysUntilDate(pol.renewalDate);
                  const isOver = Boolean(pol.overdue) || days < 0;
                  return (
                    <MVCard
                      key={pol.id}
                      tone={isOver ? 'danger' : 'surface'}
                      elevated={!isOver}
                      style={styles.polCard}
                    >
                      <View style={styles.rowTop}>
                        {isOver ? (
                          <AlertCircle size={17} color={colors.statusDanger} />
                        ) : (
                          <ShieldCheck size={17} color={colors.brandPrimary} />
                        )}
                        <Text
                          style={[
                            styles.polTitle,
                            { color: isOver ? colors.statusDangerInk : colors.textPrimary },
                          ]}
                        >
                          {pol.title}
                        </Text>
                        <MVBadge
                          label={isOver ? 'Overdue' : `${days}d left`}
                          tone={isOver ? 'danger' : 'brand'}
                        />
                      </View>
                      <Text style={[styles.subText, { color: isOver ? colors.statusDanger : colors.textTertiary }]}>
                        {pol.insurer || 'Insurer'} ·{' '}
                        {pol.premiumMinor ? formatMinorToRupees(pol.premiumMinor) : '—'} · Due{' '}
                        {pol.renewalDate}
                      </Text>
                      {!isOver ? (
                        <MVButton
                          label="Create Reminder"
                          variant="outline"
                          compact
                          onPress={() => handleCreateReminder(pol)}
                        />
                      ) : null}
                    </MVCard>
                  );
                })}
              </View>
            ) : null}
          </>
        ) : (
          (tab === 'insurance' ? policies : renewals).length === 0 ? (
            <MVEmptyState
              title="No policies here"
              subtitle="Add health, vehicle, or life insurance policies to track renewals."
              actionLabel="Add Policy"
              onAction={openAddPolicy}
            />
          ) : (
            (tab === 'insurance' ? policies : renewals).map((pol) => {
              const days = daysUntilDate(pol.renewalDate);
              const isOver = Boolean(pol.overdue) || days < 0;
              return (
                <MVCard key={pol.id} tone={isOver ? 'danger' : 'surface'} style={styles.polCard}>
                  <View style={styles.rowTop}>
                    <ShieldCheck size={17} color={isOver ? colors.statusDanger : colors.brandPrimary} />
                    <Text style={[styles.polTitle, { color: colors.textPrimary }]}>{pol.title}</Text>
                    <View style={styles.rowActions}>
                      <MVBadge label={isOver ? 'Overdue' : `${days}d left`} tone={isOver ? 'danger' : 'brand'} />
                      <Pressable
                        hitSlop={8}
                        onPress={() => openEditPolicy(pol)}
                        accessibilityLabel="Edit policy"
                        style={[styles.miniBtn, { backgroundColor: colors.bgSubtle }]}
                      >
                        <Pencil size={13} color={colors.textSecondary} />
                      </Pressable>
                      <Pressable
                        hitSlop={8}
                        onPress={() => handleDeletePolicy(pol)}
                        accessibilityLabel="Delete policy"
                        style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                      >
                        <Trash2 size={13} color={colors.statusDanger} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.subText, { color: colors.textTertiary }]}>
                    {pol.insurer || 'Insurer'} ·{' '}
                    {pol.premiumMinor ? formatMinorToRupees(pol.premiumMinor) : '—'} · Due{' '}
                    {pol.renewalDate}
                  </Text>
                  <MVButton
                    label="Create Reminder"
                    variant="outline"
                    compact
                    onPress={() => handleCreateReminder(pol)}
                  />
                </MVCard>
              );
            })
          )
        )}
      </ScrollView>

      {/* Add / Edit Asset Modal */}
      <MVSheetModal
        visible={assetModalOpen}
        title={editingAsset ? 'Edit Asset' : 'Add Asset'}
        onClose={() => {
          setAssetModalOpen(false);
          setEditingAsset(null);
        }}
      >
        <TextInput
          value={assetName}
          onChangeText={setAssetName}
          placeholder="Name (e.g. Honda Activa, MacBook)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={assetCat}
          onChangeText={setAssetCat}
          placeholder="Category (vehicle, electronics, home)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={assetCost}
          onChangeText={setAssetCost}
          placeholder="Purchase cost in ₹ (optional)"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={assetDate}
          onChangeText={setAssetDate}
          placeholder="Purchase date YYYY-MM-DD (optional)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={assetIdCode}
          onChangeText={setAssetIdCode}
          placeholder="Reg. no. / Serial no. (optional)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <MVButton label={editingAsset ? 'Update Asset' : 'Save Asset'} loading={saving} onPress={handleSaveAsset} />
      </MVSheetModal>

      {/* Add / Edit Insurance Policy Modal */}
      <MVSheetModal
        visible={policyModalOpen}
        title={editingPolicy ? 'Edit Policy' : 'Add Insurance Policy'}
        onClose={() => {
          setPolicyModalOpen(false);
          setEditingPolicy(null);
        }}
      >
        <TextInput
          value={polTitle}
          onChangeText={setPolTitle}
          placeholder="Policy title (e.g. Health Family Floater)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={polType}
          onChangeText={setPolType}
          placeholder="Type (health, bike, car, life)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={polInsurer}
          onChangeText={setPolInsurer}
          placeholder="Insurer (e.g. Star Health, HDFC Ergo)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={polNumber}
          onChangeText={setPolNumber}
          placeholder="Policy number (optional)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={polPremium}
          onChangeText={setPolPremium}
          placeholder="Annual premium in ₹ (optional)"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={polRenewal}
          onChangeText={setPolRenewal}
          placeholder="Renewal date YYYY-MM-DD"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <MVButton label={editingPolicy ? 'Update Policy' : 'Save Policy'} loading={saving} onPress={handleSavePolicy} />
      </MVSheetModal>

      {/* Log Service Modal */}
      <MVSheetModal
        visible={svcAsset !== null}
        title={svcAsset ? `Log Service · ${svcAsset.name}` : 'Log Service'}
        onClose={() => setSvcAsset(null)}
      >
        <TextInput
          value={svcDesc}
          onChangeText={setSvcDesc}
          placeholder="Description (e.g. Oil change & brake pad)"
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <TextInput
          value={svcCost}
          onChangeText={setSvcCost}
          placeholder="Cost in ₹"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <MVButton label="Save Service Log" loading={saving} onPress={handleLogService} />
      </MVSheetModal>

      {/* View Logs Modal */}
      <MVSheetModal
        visible={logsAsset !== null}
        title={logsAsset ? `${logsAsset.name} · Maintenance` : 'Maintenance Logs'}
        onClose={() => setLogsAsset(null)}
      >
        <Text style={[styles.polTitle, { color: colors.textPrimary }]}>Total Spend: {logsTotal}</Text>
        {logs.length === 0 ? (
          <Text style={[styles.subText, { color: colors.textTertiary }]}>No maintenance logs yet.</Text>
        ) : (
          logs.map((l) => (
            <MVCard key={l.id} elevated={false} style={styles.logItem}>
              <Text style={[styles.polTitle, { color: colors.textPrimary }]}>{l.title}</Text>
              <Text style={[styles.subText, { color: colors.textTertiary }]}>
                {l.servicedAt} · {l.formattedCost ?? '—'}
              </Text>
            </MVCard>
          ))
        )}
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
  section: { gap: 9 },
  assetCard: { gap: 12, padding: 15 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniBtn: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  assetTitle: { fontFamily: fonts.displayBold, fontSize: 16 },
  subText: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 2 },
  statRow: { flexDirection: 'row', gap: 10 },
  statTile: { flex: 1, borderRadius: 11, padding: 10, gap: 2 },
  tileLbl: { fontFamily: fonts.bodySemiBold, fontSize: 9.5, letterSpacing: 0.5 },
  tileVal: { fontFamily: fonts.displayBold, fontSize: 14.5 },
  btnRow: { flexDirection: 'row', gap: 8 },
  polCard: { gap: 9, padding: 14 },
  polTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13.5, flex: 1 },
  logItem: { padding: 12, gap: 2 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
  },
});
