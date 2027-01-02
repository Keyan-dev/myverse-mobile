import {
  Download,
  FileText,
  Image as ImageIcon,
  Lock,
  Pencil,
  Search,
  Trash2,
  Upload,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
  MVButton,
  MVCard,
  MVEmptyState,
  MVNavHeader,
  MVSheetModal,
} from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, radius, spacing } from '@/design/tokens';
import { apiRequest, ApiError } from '@/lib/apiClient';
import { formatFileSize } from '@/lib/format';
import type { DocumentItem } from '@/lib/types';

const CATEGORIES = ['All', 'vehicle', 'id', 'receipts', 'insurance'];

export default function DocumentVaultScreen() {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Edit metadata modal
  const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCat, setEditCat] = useState('');
  const [editTags, setEditTags] = useState('');
  const [saving, setSaving] = useState(false);

  const loadDocs = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (category !== 'All') params.set('category', category);
        const qs = params.toString();
        const res = await apiRequest<{ documents: DocumentItem[] }>(
          `/api/documents${qs ? `?${qs}` : ''}`
        );
        setDocs(res.documents);
      } catch (err) {
        Alert.alert('Vault Error', err instanceof ApiError ? err.message : 'Unable to load documents.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [query, category]
  );

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleOpen = async (doc: DocumentItem) => {
    try {
      const res = await apiRequest<{ url: string }>(`/api/documents/${doc.id}/download-url`);
      await Linking.openURL(res.url);
    } catch (err) {
      Alert.alert(
        'Cannot open document',
        err instanceof ApiError ? err.message : 'Check S3 vault credentials in backend env.'
      );
    }
  };

  const openEdit = (doc: DocumentItem) => {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditCat(doc.category);
    setEditTags(doc.tags.join(', '));
  };

  const handleSaveEdit = async () => {
    if (!editingDoc || !editTitle.trim()) return;
    setSaving(true);
    try {
      const tags = editTags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      await apiRequest(`/api/documents/${editingDoc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCat.trim().toLowerCase() || editingDoc.category,
          tags,
        }),
      });
      setEditingDoc(null);
      await loadDocs(true);
    } catch (err) {
      Alert.alert('Update failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (doc: DocumentItem) => {
    Alert.alert('Archive Document', `Remove "${doc.title}" from your vault?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/api/documents/${doc.id}`, { method: 'DELETE' });
            await loadDocs(true);
          } catch (err) {
            Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <MVNavHeader title="Document Vault" />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDocs(true)}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
          ]}
        >
          <Search size={16} color={colors.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => loadDocs()}
            placeholder="Search title, tag, category..."
            placeholderTextColor={colors.textTertiary}
            style={[styles.searchInput, { color: colors.textPrimary }]}
            returnKeyType="search"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CATEGORIES.map((c) => {
            const active = category === c;
            const label = c === 'All' ? 'All' : c === 'id' ? 'ID' : c.charAt(0).toUpperCase() + c.slice(1);
            return (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.textPrimary : colors.bgSurface,
                    borderColor: active ? colors.textPrimary : colors.borderDefault,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.bgSurface : colors.textSecondary }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brandPrimary} />
          </View>
        ) : docs.length === 0 ? (
          <MVEmptyState
            title="Vault is empty"
            subtitle="Accepted types: PDF, JPG, PNG, WEBP, TXT (max 25 MB, encrypted private S3)."
          />
        ) : (
          docs.map((doc) => {
            const isImage = doc.mimeType.startsWith('image/');
            const ext = isImage ? doc.mimeType.split('/')[1]?.toUpperCase() || 'IMG' : 'PDF';
            return (
              <MVCard key={doc.id} style={styles.docCard}>
                <View style={styles.docTop}>
                  <View
                    style={[
                      styles.fileBadge,
                      {
                        backgroundColor: isImage ? colors.bgBrandSoft : colors.bgDangerSoft,
                      },
                    ]}
                  >
                    {isImage ? (
                      <ImageIcon size={18} color={colors.brandPrimary} />
                    ) : (
                      <FileText size={18} color={colors.statusDanger} />
                    )}
                    <Text
                      style={[
                        styles.extText,
                        { color: isImage ? colors.brandPrimary : colors.statusDanger },
                      ]}
                    >
                      {ext}
                    </Text>
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.docTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {doc.title}
                    </Text>
                    <Text style={[styles.docMeta, { color: colors.textTertiary }]} numberOfLines={1}>
                      {doc.category}
                      {doc.tags.length > 0 ? ` · ${doc.tags.map((t) => `#${t}`).join(' ')}` : ''} ·{' '}
                      {formatFileSize(doc.sizeBytes)}
                    </Text>
                  </View>
                  <View style={styles.rowActions}>
                    <Pressable
                      hitSlop={8}
                      onPress={() => openEdit(doc)}
                      accessibilityLabel="Edit document metadata"
                      style={[styles.miniBtn, { backgroundColor: colors.bgSubtle }]}
                    >
                      <Pencil size={13} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable
                      hitSlop={8}
                      onPress={() => handleDelete(doc)}
                      accessibilityLabel="Archive document"
                      style={[styles.miniBtn, { backgroundColor: colors.bgDangerSoft }]}
                    >
                      <Trash2 size={13} color={colors.statusDanger} />
                    </Pressable>
                  </View>
                </View>

                <MVButton
                  label="Open / Download"
                  variant="soft"
                  compact
                  leftIcon={<Download size={14} color={colors.brandPrimary} />}
                  onPress={() => handleOpen(doc)}
                />
              </MVCard>
            );
          })
        )}

        <MVCard tone="subtle" elevated={false} style={styles.secNote}>
          <Lock size={16} color={colors.statusSuccess} />
          <Text style={[styles.secText, { color: colors.textSecondary }]}>
            Encrypted private S3 (ap-south-1). Short-lived 5-min signed URLs only. Max 25 MB per file.
          </Text>
        </MVCard>

        <MVButton
          label="Upload Document"
          leftIcon={<Upload size={16} color="#FFFFFF" />}
          onPress={() =>
            Alert.alert(
              'Direct S3 Upload',
              'Once AWS S3 vault credentials are added to your backend .env.local, install expo-document-picker to upload straight from device storage via presigned PUT URLs.'
            )
          }
        />
      </ScrollView>

      <MVSheetModal
        visible={editingDoc !== null}
        title="Edit Document Details"
        onClose={() => setEditingDoc(null)}
      >
        <TextInput
          value={editTitle}
          onChangeText={setEditTitle}
          placeholder="Document title"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={editCat}
          onChangeText={setEditCat}
          placeholder="Category (vehicle, id, receipts, insurance)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <TextInput
          value={editTags}
          onChangeText={setEditTags}
          placeholder="Tags (comma-separated)"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { backgroundColor: colors.bgSurface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
        />
        <MVButton label="Save Metadata" loading={saving} onPress={handleSaveEdit} />
      </MVSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  content: { paddingHorizontal: spacing.lg + 2, paddingTop: 6, paddingBottom: spacing.xxl, gap: 13 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  searchInput: { flex: 1, fontFamily: fonts.bodyRegular, fontSize: 13.5 },
  chips: { gap: 7 },
  chip: { borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 6 },
  chipText: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
  center: { paddingVertical: 60, alignItems: 'center' },
  docCard: { gap: 12, padding: 14 },
  docTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fileBadge: {
    width: 46,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  extText: { fontFamily: fonts.bodyBold, fontSize: 9 },
  docTitle: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  docMeta: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 2 },
  rowActions: { flexDirection: 'row', gap: 6 },
  miniBtn: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  secNote: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  secText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 16 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
  },
});
