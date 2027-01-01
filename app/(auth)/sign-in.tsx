import { AlertCircle, Lock, ShieldCheck } from 'lucide-react-native';
import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MVButton, MVCard } from '@/design/components';
import { useTheme } from '@/design/theme';
import { fonts, radius, shadows, spacing } from '@/design/tokens';
import { VerseAvatar } from '@/design/VerseAvatar';
import { ApiError } from '@/lib/apiClient';
import { useAuth } from '@/lib/authContext';
import { getLastEmail } from '@/lib/tokenStorage';

const OTP_LENGTH = 6;
const OTP_TTL_SECONDS = 600;
const RESEND_COOLDOWN_SECONDS = 60;

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function SignInScreen() {
  const { colors } = useTheme();
  const { requestOtp, verifyOtp, verifyTotp } = useAuth();

  const [email, setEmail] = useState('');
  const [mode, setMode] = useState<'otp' | 'totp'>('otp');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [codeFocused, setCodeFocused] = useState(false);
  const [expiresIn, setExpiresIn] = useState(OTP_TTL_SECONDS);
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState<'request' | 'verify' | null>(null);
  const [errorBanner, setErrorBanner] = useState<{ text: string; tone: 'danger' | 'warning' } | null>(null);

  const hiddenCodeRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    getLastEmail().then((saved) => {
      if (saved) setEmail(saved);
    });
  }, []);

  useEffect(() => {
    if (!codeSent || mode !== 'otp') return;
    const id = setInterval(() => {
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
      setResendIn((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [codeSent, mode]);

  const handleRequestCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorBanner({ text: 'Enter a valid owner email address.', tone: 'danger' });
      return;
    }

    setBusy('request');
    setErrorBanner(null);
    try {
      const res = await requestOtp(cleanEmail);
      setCodeSent(true);
      setCode('');
      setExpiresIn(res.expiresInSeconds ?? OTP_TTL_SECONDS);
      setResendIn(RESEND_COOLDOWN_SECONDS);
      setTimeout(() => hiddenCodeRef.current?.focus(), 120);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setErrorBanner({ text: err.message, tone: 'warning' });
      } else if (err instanceof ApiError) {
        setErrorBanner({ text: err.message, tone: err.status === 0 ? 'warning' : 'danger' });
      } else {
        setErrorBanner({ text: 'Could not send sign-in code. Try again.', tone: 'danger' });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleVerify = async () => {
    const digits = code.replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (digits.length !== OTP_LENGTH) {
      setErrorBanner({ text: 'Enter the full 6-digit code.', tone: 'danger' });
      return;
    }

    setBusy('verify');
    setErrorBanner(null);
    try {
      if (mode === 'totp') {
        await verifyTotp(digits);
      } else {
        await verifyOtp(email.trim().toLowerCase(), digits);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setErrorBanner({ text: err.message, tone: 'warning' });
      } else if (err instanceof ApiError && err.status === 401) {
        setErrorBanner({ text: 'Invalid or expired sign-in code.', tone: 'danger' });
      } else if (err instanceof ApiError) {
        setErrorBanner({ text: err.message, tone: err.status === 0 ? 'warning' : 'danger' });
      } else {
        setErrorBanner({ text: 'Sign-in failed. Please try again.', tone: 'danger' });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleToggleMode = () => {
    setMode((prev) => (prev === 'otp' ? 'totp' : 'otp'));
    setCode('');
    setErrorBanner(null);
    setTimeout(() => hiddenCodeRef.current?.focus(), 120);
  };

  const digits = code.replace(/\D/g, '').slice(0, OTP_LENGTH);
  const showCodeBoxes = mode === 'totp' || codeSent;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCanvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Figma-faithful Brand Hero with Verse AI Orb */}
          <View style={styles.hero}>
            <View
              style={[
                styles.avatarHalo,
                {
                  backgroundColor: colors.bgAiSoft,
                  borderColor: colors.bgAiBorder,
                },
                shadows.aiPill,
              ]}
            >
              <VerseAvatar size={76} accessibilityLabel="Verse AI companion avatar" />
            </View>
            <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>MyVerse</Text>
            <Text style={[styles.tagline, { color: colors.textSecondary }]}>
              Your calm space. Powered by Verse AI.
            </Text>
          </View>

          {/* Inline Error / Rate-limit / Offline Banner */}
          {errorBanner ? (
            <MVCard
              tone={errorBanner.tone}
              elevated={false}
              style={styles.banner}
            >
              <AlertCircle
                size={16}
                color={
                  errorBanner.tone === 'warning'
                    ? colors.statusWarningInk
                    : colors.statusDanger
                }
              />
              <Text
                style={[
                  styles.bannerText,
                  {
                    color:
                      errorBanner.tone === 'warning'
                        ? colors.statusWarningInk
                        : colors.statusDangerInk,
                  },
                ]}
              >
                {errorBanner.text}
              </Text>
            </MVCard>
          ) : null}

          {/* Main Auth Card */}
          <MVCard tone="subtle" elevated={false} style={styles.authCard}>
            {mode === 'otp' ? (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textTertiary }]}>
                    EMAIL
                  </Text>
                  <TextInput
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      setErrorBanner(null);
                    }}
                    placeholder="owner@example.com"
                    placeholderTextColor={colors.textTertiary}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    autoComplete="email"
                    editable={busy === null}
                    style={[
                      styles.emailInput,
                      {
                        backgroundColor: colors.bgSurface,
                        borderColor: colors.borderStrong,
                        color: colors.textPrimary,
                      },
                    ]}
                  />
                </View>

                <MVButton
                  label={codeSent ? 'Send New Code' : 'Send Sign-In Code'}
                  variant={codeSent ? 'soft' : 'primary'}
                  loading={busy === 'request'}
                  disabled={busy !== null || (codeSent && resendIn > 0)}
                  onPress={handleRequestCode}
                />
              </>
            ) : (
              <View style={styles.totpHeader}>
                <Text style={[styles.inputLabel, { color: colors.textTertiary }]}>
                  AUTHENTICATOR APP (TOTP)
                </Text>
                <Text style={[styles.totpHint, { color: colors.textSecondary }]}>
                  Enter the current 6-digit code from your authenticator app. Works offline too.
                </Text>
              </View>
            )}

            {showCodeBoxes ? (
              <>
                {mode === 'otp' ? (
                  <View style={styles.dividerRow}>
                    <View style={[styles.dividerLine, { backgroundColor: colors.borderDefault }]} />
                    <Text style={[styles.dividerLabel, { color: colors.textTertiary }]}>
                      CODE SENT TO EMAIL
                    </Text>
                    <View style={[styles.dividerLine, { backgroundColor: colors.borderDefault }]} />
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textTertiary }]}>
                    6-DIGIT SIGN-IN CODE
                  </Text>

                  <Pressable
                    onPress={() => hiddenCodeRef.current?.focus()}
                    style={styles.otpRow}
                    accessibilityRole="button"
                    accessibilityLabel="Enter 6-digit code"
                  >
                    {Array.from({ length: OTP_LENGTH }).map((_, index) => {
                      const char = digits[index];
                      const isFocusedSlot =
                        codeFocused &&
                        (index === digits.length ||
                          (digits.length === OTP_LENGTH && index === OTP_LENGTH - 1));
                      return (
                        <View
                          key={index}
                          style={[
                            styles.otpBox,
                            {
                              backgroundColor: colors.bgSurface,
                              borderColor: isFocusedSlot
                                ? colors.brandPrimary
                                : char
                                  ? colors.borderStrong
                                  : colors.borderDefault,
                              borderWidth: isFocusedSlot ? 2 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.otpDigit,
                              { color: char ? colors.textPrimary : colors.borderStrong },
                            ]}
                          >
                            {char ?? '•'}
                          </Text>
                        </View>
                      );
                    })}
                  </Pressable>

                  {/* Hidden numeric input handles paste, autofill, and keyboard cleanly */}
                  <TextInput
                    ref={hiddenCodeRef}
                    value={digits}
                    onChangeText={(val) => {
                      setCode(val.replace(/\D/g, '').slice(0, OTP_LENGTH));
                      setErrorBanner(null);
                    }}
                    onFocus={() => setCodeFocused(true)}
                    onBlur={() => setCodeFocused(false)}
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    maxLength={OTP_LENGTH}
                    style={styles.hiddenInput}
                    accessibilityLabel="Six digit sign-in code input"
                  />

                  {mode === 'otp' ? (
                    <View style={styles.timerRow}>
                      <Text style={[styles.timerText, { color: colors.textTertiary }]}>
                        {expiresIn > 0
                          ? `Expires in ${formatTimer(expiresIn)}`
                          : 'Code expired'}
                      </Text>
                      <Pressable
                        disabled={resendIn > 0 || busy !== null}
                        onPress={handleRequestCode}
                        hitSlop={8}
                      >
                        <Text
                          style={[
                            styles.resendText,
                            {
                              color:
                                resendIn > 0 ? colors.textTertiary : colors.brandPrimary,
                            },
                          ]}
                        >
                          {resendIn > 0 ? `Resend (${resendIn}s)` : 'Resend code'}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>

                <MVButton
                  label="Sign In"
                  variant="primary"
                  loading={busy === 'verify'}
                  disabled={busy !== null || digits.length !== OTP_LENGTH}
                  onPress={handleVerify}
                />
              </>
            ) : null}
          </MVCard>

          {/* TOTP / OTP Toggle */}
          <MVButton
            label={
              mode === 'otp'
                ? 'Use Authenticator App (TOTP)'
                : 'Back to Email Sign-In Code'
            }
            variant="outline"
            disabled={busy !== null}
            onPress={handleToggleMode}
            leftIcon={<ShieldCheck size={16} color={colors.brandPrimary} />}
            style={styles.totpToggle}
          />

          {/* Security Footer */}
          <View style={styles.footerNote}>
            <Lock size={13} color={colors.textTertiary} />
            <Text style={[styles.footerText, { color: colors.textTertiary }]}>
              JWT in memory · Rotating token in SecureStore
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl + 4,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxl,
    justifyContent: 'center',
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.xl,
  },
  hero: {
    alignItems: 'center',
    gap: 8,
  },
  avatarHalo: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  brandTitle: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  tagline: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  bannerText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 12.5,
    lineHeight: 17,
  },
  authCard: {
    padding: spacing.xl,
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  inputLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.7,
  },
  emailInput: {
    borderWidth: 1,
    borderRadius: radius.md - 2,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    minHeight: 48,
  },
  totpHeader: {
    gap: 4,
  },
  totpHint: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  otpBox: {
    flex: 1,
    height: 52,
    borderRadius: radius.md - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpDigit: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    lineHeight: 24,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  timerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  timerText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  resendText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
  },
  totpToggle: {
    width: '100%',
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11.5,
  },
});
