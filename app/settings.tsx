import { LogOut, RotateCcw } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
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
import { useAuth } from '@/lib/authContext';
import { formatRelativeTime } from '@/lib/format';
import type {
  ActivityLogItem,
  ApiTokenItem,
  PendingActionItem,
  SessionItem,
} from '@/lib/types';

type SubTab = 'pending' | 'activity' | 'system';

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { signOut } = useAuth();
  const [tab, setTab] = useState<SubTab>('pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [pending, setPending] = useState<PendingActionItem[]>([]);
  const [activity, setActivity] = useState<ActivityLogItem[]>([]);
  const [tokens, setTokens] = useState<ApiTokenItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);

  const [tokModal, setTokModal] = useState(false);
  const [tokName, setTokName] = useState('');
  const [createdTokenOnce, setCreatedTokenOnce] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [pRes, aRes, tRes, sRes] = await Promise.all([
        apiRequest<{ actions: PendingActionItem[] }>('/api/safety/pending?status=PENDING'),
        apiRequest<{ entries: ActivityLogItem[] }>('/api/safety/activity?limit=25'),
        apiRequest<{ tokens: ApiTokenItem[] }>('/api/auth/tokens'),
        apiRequest<{ sessions: SessionItem[] }>('/api/auth/sessions'),
      ]);
      setPending(pRes.actions);
      setActivity(aRes.entries);
      setTokens(tRes.tokens);
      setSessions(sRes.sessions);
    } catch (err) {
      Alert.alert('Load failed', err instanceof ApiError ? err.message : 'Unable to load settings.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirm = async (id: string) => {
    try {
      await apiRequest(`/api/safety/pending/${id}/confirm`, { method: 'POST' });
      await loadData(true);
    } catch (err) {
      Alert.alert('Confirm failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await apiRequest(`/api/safety/pending/${id}/cancel`, { method: 'POST' });
      await loadData(true);
    } catch (err) {
      Alert.alert('Cancel failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const handleUndo = async (id: string) => {
    try {
      await apiRequest(`/api/safety/activity/${id}/undo`, { method: 'POST' });
      await loadData(true);
    } catch (err) {
      Alert.alert('Undo unavailable', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const handleExport = async (format: 'json' | 'csv') => {
    try {
      const res = await apiRequest<unknown>(`/api/export?format=${format}`);
      Alert.alert(
        `Export ready (${format.toUpperCase()})`,
        Platform.OS === 'web'
          ? 'Export fetched cleanly without secrets.'
          : `${typeof res === 'string' ? res.length : JSON.stringify(res).length} bytes exported (secrets redacted).`
      );
    } catch (err) {
      Alert.alert('Export failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const handleCreateToken = async () => {
    if (!tokName.trim()) return;
    try {
      const res = await apiRequest<{ token: string }>('/api/auth/tokens', {
        method: 'POST',
        body: JSON.stringify({
          name: tokName.trim(),
          scopes: ['read', 'write'],
        }),
      });
      setCreatedTokenOnce(res.token);
      setTokName('');
      await loadData(true);
    } catch (err) {
      Alert.alert('Create failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const handleRevokeToken = async (id: string) => {
    await apiRequest(`/api/auth/tokens/${id}`, { method: 'DELETE' });
    await loadData(true);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <MVNavHeader title="Activity & Settings" />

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
        <MVSegmentedControl<SubTab>
          items={[
            { key: 'pending', label: `Pending (${pending.length})` },
            { key: 'activity', label: 'Activity' },
            { key: 'system', label: 'System' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
          </View>
        ) : tab === 'pending' ? (
          <>
            {pending.length === 0 ? (
              <MVEmptyState
                title="No pending confirmations"
                subtitle="High-value or destructive Verse AI / MCP requests appear here for your approval."
              />
            ) : (
              pending.map((item) => (
                <MVCard key={item.id} tone="warning" elevated={false} style={styles.pendCard}>
                  <View style={styles.rowBetween}>
                    <MVBadge label={item.source} tone="warning" />
                    <Text style={[styles.expText, { color: colors.statusWarningInk }]}>
                      Expires {formatRelativeTime(item.expiresAt)}
                    </Text>
                  </View>
                  <Text style={[styles.pendTitle, { color: colors.statusWarningInk }]}>
                    {item.summary}
                  </Text>
                  <Text style={[styles.subText, { color: colors.statusWarningInk }]}>
                    Tool: {item.toolName}. Requires explicit owner confirmation.
                  </Text>
                  <View style={styles.btnRow}>
                    <MVButton
                      label="Cancel"
                      variant="outline"
                      compact
                      onPress={() => handleCancel(item.id)}
                      style={styles.flex1}
                    />
                    <MVButton
                      label="Confirm"
                      variant="danger"
                      compact
                      onPress={() => handleConfirm(item.id)}
                      style={styles.flex1}
                    />
                  </View>
                </MVCard>
              ))
            )}

            {activity.length > 0 ? (
              <View style={styles.section}>
                <MVSectionLabel>RECENT AUDIT LOG (REDACTED)</MVSectionLabel>
                {activity.slice(0, 3).map((entry) => (
                  <MVCard key={entry.id} style={styles.actCard}>
                    <View style={styles.rowBetween}>
                      <View style={styles.actHead}>
                        <MVBadge label={entry.source} tone={entry.source === 'AI_AGENT' ? 'ai' : 'neutral'} />
                        <Text style={[styles.actTitle, { color: colors.textPrimary }]}>
                          {entry.action} {entry.entityType}
                        </Text>
                      </View>
                      {entry.revertedAt ? (
                        <MVBadge label="Reverted" tone="neutral" />
                      ) : (
                        <Pressable onPress={() => handleUndo(entry.id)} style={[styles.undoPill, { backgroundColor: colors.bgSubtle }]}>
                          <RotateCcw size={11} color={colors.textSecondary} />
                          <Text style={[styles.undoText, { color: colors.textSecondary }]}>Undo</Text>
                        </Pressable>
                      )}
                    </View>
                    <Text style={[styles.subText, { color: colors.textTertiary }]}>
                      {formatRelativeTime(entry.createdAt)} · Secrets redacted
                    </Text>
                  </MVCard>
                ))}
              </View>
            ) : null}
          </>
        ) : tab === 'activity' ? (
          activity.length === 0 ? (
            <MVEmptyState title="No audit activity yet" subtitle="Every change is logged here safely." />
          ) : (
            activity.map((entry) => (
              <MVCard key={entry.id} style={styles.actCard}>
                <View style={styles.rowBetween}>
                  <View style={styles.actHead}>
                    <MVBadge label={entry.source} tone={entry.source === 'AI_AGENT' ? 'ai' : 'neutral'} />
                    <Text style={[styles.actTitle, { color: colors.textPrimary }]}>
                      {entry.action} {entry.entityType}
                    </Text>
                  </View>
                  {entry.revertedAt ? (
                    <MVBadge label="Reverted" tone="neutral" />
                  ) : (
                    <Pressable onPress={() => handleUndo(entry.id)} style={[styles.undoPill, { backgroundColor: colors.bgSubtle }]}>
                      <RotateCcw size={11} color={colors.textSecondary} />
                      <Text style={[styles.undoText, { color: colors.textSecondary }]}>Undo</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={[styles.subText, { color: colors.textTertiary }]}>
                  {formatRelativeTime(entry.createdAt)}
                </Text>
              </MVCard>
            ))
          )
        ) : (
          <View style={styles.section}>
            <MVSectionLabel>SYSTEM &amp; ACCESS</MVSectionLabel>
            <MVCard style={styles.sysCard}>
              <View style={styles.rowBetween}>
                <Text style={[styles.actTitle, { color: colors.textPrimary }]}>Data Export</Text>
                <View style={styles.btnRowSmall}>
                  <MVButton label="JSON" variant="soft" compact onPress={() => handleExport('json')} />
                  <MVButton label="CSV" variant="soft" compact onPress={() => handleExport('csv')} />
                </View>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.bgSubtle }]} />
              <Pressable onPress={() => setTokModal(true)} style={styles.rowBetween}>
                <View>
                  <Text style={[styles.actTitle, { color: colors.textPrimary }]}>MCP API Tokens</Text>
                  <Text style={[styles.subText, { color: colors.textTertiary }]}>
                    {tokens.filter((t) => !t.revokedAt).length} active scoped mv_ tokens
                  </Text>
                </View>
                <MVBadge label="Manage" tone="brand" />
              </Pressable>
              <View style={[styles.divider, { backgroundColor: colors.bgSubtle }]} />
              <View style={styles.rowBetween}>
                <View>
                  <Text style={[styles.actTitle, { color: colors.textPrimary }]}>Active Sessions</Text>
                  <Text style={[styles.subText, { color: colors.textTertiary }]}>
                    {sessions.filter((s) => !s.revokedAt).length} signed-in devices
                  </Text>
                </View>
              </View>
            </MVCard>
          </View>
        )}

        <MVButton
          label="Sign Out"
          variant="outline"
          onPress={signOut}
          leftIcon={<LogOut size={16} color={colors.statusDanger} />}
          style={[styles.signOutBtn, { borderColor: colors.bgDangerBorder }]}
        />
      </ScrollView>

      {/* MCP API Tokens Modal */}
      <MVSheetModal
        visible={tokModal}
        title="MCP API Tokens"
        onClose={() => {
          setTokModal(false);
          setCreatedTokenOnce(null);
        }}
      >
        {createdTokenOnce ? (
          <MVCard tone="warning" elevated={false} style={styles.pendCard}>
            <Text style={[styles.actTitle, { color: colors.statusWarningInk }]}>
              Copy token now (shown once):
            </Text>
            <Text selectable style={[styles.tokenText, { color: colors.textPrimary }]}>
              {createdTokenOnce}
            </Text>
          </MVCard>
        ) : null}
        <TextInput
          value={tokName}
          onChangeText={setTokName}
          placeholder="Token label (e.g. Desktop MCP)"
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.input,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary },
          ]}
        />
        <MVButton label="Create Scoped Token" onPress={handleCreateToken} />
        {tokens.map((t) => (
          <View key={t.id} style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={[styles.actTitle, { color: colors.textPrimary }]}>{t.name}</Text>
              <Text style={[styles.subText, { color: colors.textTertiary }]}>
                {t.scopes.join(', ')} {t.revokedAt ? '· REVOKED' : ''}
              </Text>
            </View>
            {!t.revokedAt ? (
              <MVButton label="Revoke" variant="outline" compact onPress={() => handleRevokeToken(t.id)} />
            ) : null}
          </View>
        ))}
      </MVSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  content: { paddingHorizontal: spacing.lg + 2, paddingTop: 6, paddingBottom: spacing.xxl, gap: 13 },
  center: { paddingVertical: 60, alignItems: 'center' },
  section: { gap: 8 },
  pendCard: { gap: 10, padding: 15 },
  pendTitle: { fontFamily: fonts.displayBold, fontSize: 15 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  expText: { fontFamily: fonts.bodySemiBold, fontSize: 11 },
  subText: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 8 },
  btnRowSmall: { flexDirection: 'row', gap: 6 },
  actCard: { gap: 6, padding: 13 },
  actHead: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  actTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  undoPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  undoText: { fontFamily: fonts.bodySemiBold, fontSize: 11 },
  sysCard: { gap: 12, padding: 14 },
  divider: { height: 1, width: '100%' },
  signOutBtn: { marginTop: 8 },
  tokenText: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
  },
});
