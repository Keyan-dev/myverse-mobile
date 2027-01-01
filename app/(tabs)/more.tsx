import { useRouter } from 'expo-router';
import {
  CheckSquare,
  ChevronRight,
  FolderLock,
  ShieldCheck,
  Wrench,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MVCard, MVSectionLabel, MVSegmentedControl } from '@/design/components';
import { type ThemePreference, useTheme } from '@/design/theme';
import { fonts, spacing } from '@/design/tokens';

const MENU = [
  {
    route: '/tasks' as const,
    title: 'Tasks & Reminders',
    sub: 'Overdue alerts, 30-day upcoming & recurring',
    Icon: CheckSquare,
  },
  {
    route: '/vault' as const,
    title: 'Document Vault',
    sub: 'Private S3 encrypted PDFs & receipts',
    Icon: FolderLock,
  },
  {
    route: '/assets' as const,
    title: 'Assets & Insurance',
    sub: 'Maintenance totals & 60-day renewals',
    Icon: Wrench,
  },
  {
    route: '/settings' as const,
    title: 'Activity, Safety & Settings',
    sub: 'Pending confirmations, audit log, tokens & export',
    Icon: ShieldCheck,
  },
];

export default function MoreMenuScreen() {
  const { colors, preference, setPreference } = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>More</Text>

        <MVCard style={styles.listCard}>
          {MENU.map((item, idx) => {
            const IconComp = item.Icon;
            return (
              <React.Fragment key={item.route}>
                {idx > 0 ? <View style={[styles.divider, { backgroundColor: colors.bgSubtle }]} /> : null}
                <Pressable onPress={() => router.push(item.route)} style={styles.row}>
                  <View style={[styles.iconBox, { backgroundColor: colors.bgBrandSoft }]}>
                    <IconComp size={18} color={colors.brandPrimary} />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                    <Text style={[styles.rowSub, { color: colors.textTertiary }]}>{item.sub}</Text>
                  </View>
                  <ChevronRight size={17} color={colors.textTertiary} />
                </Pressable>
              </React.Fragment>
            );
          })}
        </MVCard>

        <View style={styles.themeSec}>
          <MVSectionLabel>APPEARANCE</MVSectionLabel>
          <MVSegmentedControl<ThemePreference>
            items={[
              { key: 'light', label: 'Light' },
              { key: 'dark', label: 'Dark' },
              { key: 'system', label: 'System' },
            ]}
            value={preference}
            onChange={setPreference}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  content: { paddingHorizontal: spacing.lg + 2, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: 16 },
  title: { fontFamily: fonts.displayExtraBold, fontSize: 24, letterSpacing: -0.5 },
  listCard: { padding: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 2 },
  iconBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  rowSub: { fontFamily: fonts.bodyRegular, fontSize: 11.5, marginTop: 1 },
  divider: { height: 1, width: '100%' },
  themeSec: { gap: 8 },
});
