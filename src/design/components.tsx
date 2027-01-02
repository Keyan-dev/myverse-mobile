import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Home,
  LayoutGrid,
  Wallet,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme';
import { fonts, radius, shadows, spacing } from './tokens';
import { VerseAvatar } from './VerseAvatar';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface MVCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'subtle' | 'ai' | 'danger' | 'warning' | 'brand' | 'success';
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
    success: { bg: colors.bgSuccessSoft, border: colors.bgSuccessBorder },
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
  compact?: boolean;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function MVButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  compact = false,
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
          <Text style={[styles.buttonLabel, compact ? styles.buttonLabelCompact : null, { color: textColor }]}>
            {label}
          </Text>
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
          style={[styles.buttonBase, compact ? styles.buttonCompact : null, shadows.aiPill]}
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
        compact ? styles.buttonCompact : null,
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

export function MVSegmentedControl<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmentTrack, { backgroundColor: colors.bgSegmentTrack }]}>
      {items.map((item) => {
        const active = item.key === value;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.segmentItem,
              active ? [styles.segmentActive, { backgroundColor: colors.bgSurface }, shadows.card] : null,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segmentLabel,
                {
                  color: active ? colors.textPrimary : colors.textTertiary,
                  fontFamily: active ? fonts.bodySemiBold : fonts.bodyMedium,
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MVDateStepper({
  label,
  onPrev,
  onNext,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.dateStepper,
        { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
      ]}
    >
      <Pressable onPress={onPrev} hitSlop={10} accessibilityLabel="Previous day">
        <ChevronLeft size={18} color={colors.textSecondary} />
      </Pressable>
      <Text style={[styles.dateStepperText, { color: colors.textPrimary }]}>{label}</Text>
      <Pressable onPress={onNext} hitSlop={10} accessibilityLabel="Next day">
        <ChevronRight size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

export function MVNavHeader({
  title,
  right,
}: {
  title: string;
  right?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <View style={styles.navHeader}>
      <View style={styles.navLeft}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          accessibilityLabel="Go back"
          style={[
            styles.backButton,
            { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault },
          ]}
        >
          <ChevronLeft size={19} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right ? <View>{right}</View> : null}
    </View>
  );
}

export function MVEmptyState({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <MVCard tone="surface" elevated={false} style={styles.emptyCard}>
      <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
      {actionLabel && onAction ? (
        <MVButton label={actionLabel} variant="soft" compact onPress={onAction} style={styles.emptyBtn} />
      ) : null}
    </MVCard>
  );
}

export function MVSheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.modalOverlay,
          { paddingBottom: keyboardHeight > 0 ? keyboardHeight : 0 },
        ]}
      >
        <Pressable style={styles.modalBackdrop} onPress={onClose} />
        <View
          style={[
            styles.modalSheet,
            {
              backgroundColor: colors.bgCanvas,
              borderColor: colors.borderDefault,
              paddingBottom: keyboardHeight > 0 ? spacing.lg : spacing.xxl,
            },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{title}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.modalClose, { backgroundColor: colors.bgSubtle }]}
            >
              <X size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.modalBody}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export interface MVTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  emitter: {
    emit: (options: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented?: boolean };
  };
  navigateToTab: (routeKey: string) => void;
}

/**
 * Figma-faithful 5-tab bar: Home | Finance | [Verse AI orb] | Diary | More
 */
export function MVBottomTabBar({ state, emitter, navigateToTab }: MVTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const tabMeta: Record<string, { label: string; Icon: typeof Home }> = {
    index: { label: 'Home', Icon: Home },
    finance: { label: 'Finance', Icon: Wallet },
    chat: { label: 'Verse AI', Icon: Home },
    diary: { label: 'Diary', Icon: BookOpen },
    more: { label: 'More', Icon: LayoutGrid },
  };

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: colors.bgSurface,
          borderTopColor: colors.borderDefault,
          paddingBottom: Math.max(insets.bottom, 12),
        },
      ]}
    >
      {state.routes.map((route, idx) => {
        const isFocused = state.index === idx;
        const meta = tabMeta[route.name] ?? { label: route.name, Icon: Home };

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event?.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        if (route.name === 'chat') {
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel="Verse AI chat"
              style={styles.aiTabWrap}
            >
              <View
                style={[
                  styles.aiTabPill,
                  {
                    backgroundColor: colors.bgAiSoft,
                    borderColor: isFocused ? colors.brandAi : colors.bgAiBorder,
                  },
                ]}
              >
                <VerseAvatar size={28} />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isFocused ? colors.brandAi : colors.textTertiary,
                    fontFamily: isFocused ? fonts.bodyBold : fonts.bodySemiBold,
                  },
                ]}
              >
                Verse AI
              </Text>
            </Pressable>
          );
        }

        const tint = isFocused ? colors.brandPrimary : colors.textTertiary;
        const IconComp = meta.Icon;

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            style={styles.tabItem}
          >
            <IconComp size={20} color={tint} strokeWidth={isFocused ? 2.2 : 1.75} />
            <Text
              style={[
                styles.tabLabel,
                {
                  color: tint,
                  fontFamily: isFocused ? fonts.bodySemiBold : fonts.bodyMedium,
                },
              ]}
            >
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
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
  buttonCompact: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: radius.sm,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  buttonIcon: { alignItems: 'center', justifyContent: 'center' },
  buttonLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.1,
  },
  buttonLabelCompact: {
    fontSize: 12.5,
    lineHeight: 16,
  },
  disabled: { opacity: 0.55 },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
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
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {},
  segmentLabel: { fontSize: 12, lineHeight: 15 },
  dateStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dateStepperText: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    gap: spacing.sm,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 19,
    letterSpacing: -0.3,
    flex: 1,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
  },
  emptyTitle: { fontFamily: fonts.displaySemiBold, fontSize: 15, textAlign: 'center' },
  emptySubtitle: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  emptyBtn: { marginTop: 4 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(28, 25, 23, 0.38)' },
  modalSheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitle: { fontFamily: fonts.displayBold, fontSize: 18, letterSpacing: -0.3 },
  modalClose: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  modalBody: { gap: 12, paddingBottom: 16 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  aiTabWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  aiTabPill: {
    width: 50,
    height: 36,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: 13,
  },
});
