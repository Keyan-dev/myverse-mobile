import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MVBadge, MVButton, MVCard } from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, spacing } from '@/design/tokens';
import { VerseAvatar } from '@/design/VerseAvatar';
import { useAuth } from '@/lib/authContext';

/**
 * Post-auth session gate for Task 7.1 verification.
 * Full Home Dashboard + 5-tab navigation + core screens arrive in Task 7.2.
 */
export default function AuthenticatedPlaceholder() {
  const { colors } = useTheme();
  const { ownerEmail, signOut } = useAuth();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <View style={styles.container}>
        <MVCard style={styles.card}>
          <VerseAvatar size={64} />
          <MVBadge label="Signed In Securely" tone="success" style={styles.centerBadge} />
          <Text style={[styles.title, { color: colors.textPrimary }]}>Welcome to MyVerse</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {ownerEmail
              ? `Active session for ${ownerEmail}.`
              : 'Active owner session verified via rotating refresh token.'}
          </Text>
          <Text style={[styles.note, { color: colors.textTertiary }]}>
            Task 7.1 scaffold is verified. Home Dashboard, Finance, Daily Diary, Vault, Assets, and
            Verse AI Chat follow in Tasks 7.2 and 7.3.
          </Text>
          <MVButton
            label="Sign Out"
            variant="outline"
            onPress={signOut}
            style={styles.button}
          />
        </MVCard>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    padding: spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
  },
  centerBadge: { alignSelf: 'center' },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  note: {
    fontFamily: fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  button: {
    width: '100%',
    marginTop: spacing.sm,
  },
});
