import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MVBadge, MVCard } from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, spacing } from '@/design/tokens';
import { VerseAvatar } from '@/design/VerseAvatar';

/**
 * Verse AI Chat tab slot (Task 7.3 upgrades this to full SSE streaming chat
 * with inline PendingAction confirm/cancel cards and Groq fallback links).
 */
export default function VerseAiChatPlaceholder() {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <View style={styles.wrap}>
        <MVCard tone="ai" style={styles.card}>
          <VerseAvatar size={64} />
          <MVBadge label="Groq Free · Connected" tone="ai" style={styles.center} />
          <Text style={[styles.title, { color: colors.brandAiInk }]}>Verse AI Chat</Text>
          <Text style={[styles.copy, { color: colors.brandAiInk }]}>
            Streaming assistant chat with inline safety confirmations and verified tool badges ships
            next in Task 7.3.
          </Text>
        </MVCard>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  wrap: { flex: 1, padding: spacing.xl, justifyContent: 'center' },
  card: { alignItems: 'center', gap: 10, padding: spacing.xxl },
  center: { alignSelf: 'center' },
  title: { fontFamily: fonts.displayBold, fontSize: 22 },
  copy: { fontFamily: fonts.bodyRegular, fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
});
