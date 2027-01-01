import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from './theme';
import { fonts, radius, shadows, spacing } from './tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface MVCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'subtle' | 'ai' | 'danger' | 'warning' | 'brand';
  elevated?: boolean;
}

export function MVCard({
  children,
  style,
  tone = 'surface',
  elevated = true,
}: MVCardProps) {
  const { colors } = useTheme();
  const paletteMap = {
    surface: { bg: colors.bgSurface, border: colors.borderDefault },
    subtle: { bg: colors.bgSubtle, border: colors.borderDefault },
    ai: { bg: colors.bgAiSoft, border: colors.bgAiBorder },
    brand: { bg: colors.bgBrandSoft, border: colors.bgBrandBorder },
    warning: { bg: colors.bgWarningSoft, border: colors.bgWarningBorder },
    danger: { bg: colors.bgDangerSoft, border: colors.bgDangerBorder },
  }[tone];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: paletteMap.bg, borderColor: paletteMap.border },
        elevated ? shadows.card : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

interface MVButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'soft' | 'outline' | 'ai' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function MVButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  leftIcon,
  style,
}: MVButtonProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (!isDisabled) {
      scale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
    }
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 16, stiffness: 280 });
  };

  const textColor =
    variant === 'primary' || variant === 'ai' || variant === 'danger'
      ? '#FFFFFF'
      : variant === 'soft'
        ? colors.brandPrimary
        : colors.textPrimary;

  const innerContent = (
    <View style={styles.buttonInner}>
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {leftIcon ? <View style={styles.buttonIcon}>{leftIcon}</View> : null}
          <Text style={[styles.buttonLabel, { color: textColor }]}>{label}</Text>
        </>
      )}
    </View>
  );

  if (variant === 'ai') {
    return (
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[animatedStyle, isDisabled ? styles.disabled : null, style]}
      >
        <LinearGradient
          colors={[colors.brandAiStart, colors.brandAiEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.buttonBase, shadows.aiPill]}
        >
          {innerContent}
        </LinearGradient>
      </AnimatedPressable>
    );
  }

  const surfaceStyle =
    variant === 'primary'
      ? { backgroundColor: colors.brandPrimary, borderColor: 'transparent' }
      : variant === 'soft'
        ? { backgroundColor: colors.bgBrandSoft, borderColor: 'transparent' }
        : variant === 'danger'
          ? { backgroundColor: colors.statusDanger, borderColor: 'transparent' }
          : { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault, borderWidth: 1 };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        animatedStyle,
        styles.buttonBase,
        surfaceStyle,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {innerContent}
    </AnimatedPressable>
  );
}

interface MVBadgeProps {
  label: string;
  tone?: 'brand' | 'ai' | 'success' | 'warning' | 'danger' | 'neutral';
  style?: StyleProp<ViewStyle>;
}

export function MVBadge({ label, tone = 'brand', style }: MVBadgeProps) {
  const { colors } = useTheme();
  const map = {
    brand: { bg: colors.bgBrandSoft, fg: colors.brandPrimary },
    ai: { bg: colors.bgAiPill, fg: colors.brandAiInk },
    success: { bg: colors.bgSuccessSoft, fg: colors.statusSuccess },
    warning: { bg: colors.bgWarningSoft, fg: colors.statusWarningInk },
    danger: { bg: colors.bgDangerSoft, fg: colors.statusDanger },
    neutral: { bg: colors.bgSubtle, fg: colors.textSecondary },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: map.bg }, style]}>
      <Text style={[styles.badgeText, { color: map.fg }]}>{label}</Text>
    </View>
  );
}

export function MVSectionLabel({ children }: { children: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  buttonBase: {
    borderRadius: radius.md - 2,
    paddingVertical: 13,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.1,
  },
  disabled: {
    opacity: 0.55,
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.1,
  },
  sectionLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
