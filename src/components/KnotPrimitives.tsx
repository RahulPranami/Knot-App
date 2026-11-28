import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import {
  knotHitSlop,
  knotRadius,
  knotShadow,
  knotSpace,
  knotTheme,
  knotTouchTargetMin,
  knotTypography,
} from '@/lib/theme';

export type KnotButtonVariant = 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost';

export interface KnotButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: KnotButtonVariant;
  icon?: KnotIconName;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Accessible, tactile button primitive with 44pt/48dp minimum touch target, press scale, and loading indicator.
 */
export function KnotButton({
  label,
  variant = 'primary',
  icon,
  iconPosition = 'left',
  loading = false,
  compact = false,
  disabled,
  style,
  accessibilityLabel,
  ...rest
}: KnotButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  const containerVariant =
    variant === 'accent'
      ? styles.btnAccent
      : variant === 'secondary'
        ? styles.btnSecondary
        : variant === 'danger'
          ? styles.btnDanger
          : variant === 'ghost'
            ? styles.btnGhost
            : styles.btnPrimary;

  const textColor =
    variant === 'primary' || variant === 'accent'
      ? knotTheme.surface
      : variant === 'danger'
        ? knotTheme.danger
        : variant === 'ghost'
          ? knotTheme.plum
          : knotTheme.plumDeep;

  const rippleColor =
    variant === 'primary' || variant === 'accent'
      ? 'rgba(255, 255, 255, 0.22)'
      : 'rgba(121, 53, 76, 0.12)';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      android_ripple={{ color: rippleColor }}
      disabled={isDisabled}
      hitSlop={compact ? knotHitSlop : undefined}
      style={({ pressed }) => [
        styles.btnBase,
        compact ? styles.btnCompact : styles.btnStandard,
        containerVariant,
        isDisabled && styles.btnDisabled,
        pressed && !isDisabled && styles.btnPressed,
        style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon && iconPosition === 'left' ? (
            <KnotIcon name={icon} size={compact ? 15 : 17} color={textColor} />
          ) : null}
          <Text style={[compact ? styles.btnTextCompact : styles.btnText, { color: textColor }]}>
            {label}
          </Text>
          {icon && iconPosition === 'right' ? (
            <KnotIcon name={icon} size={compact ? 15 : 17} color={textColor} />
          ) : null}
        </>
      )}
    </Pressable>
  );
}

export interface KnotCardProps {
  children: ReactNode;
  variant?: 'default' | 'elevated' | 'tinted';
  style?: StyleProp<ViewStyle>;
}

/**
 * Calibrated surface container with consistent border radius, 8dp padding rhythm, and soft plum shadow.
 */
export function KnotCard({ children, variant = 'default', style }: KnotCardProps) {
  return (
    <View
      style={[
        styles.cardBase,
        variant === 'elevated' && knotShadow.hero,
        variant === 'default' && knotShadow.card,
        variant === 'tinted' && styles.cardTinted,
        style,
      ]}>
      {children}
    </View>
  );
}

export interface KnotEmptyStateProps {
  icon: KnotIconName;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Helpful, warm empty state with icon badge, guidance copy, and optional primary CTA.
 */
export function KnotEmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: KnotEmptyStateProps) {
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIconCircle}>
        <KnotIcon name={icon} size={24} color={knotTheme.coralInk} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {actionLabel && onAction ? (
        <KnotButton
          label={actionLabel}
          variant="secondary"
          compact
          onPress={onAction}
          style={styles.emptyAction}
        />
      ) : null}
    </View>
  );
}

export interface KnotFeedbackBannerProps {
  tone: 'error' | 'success' | 'info' | 'warning';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Accessible status/error banner pairing semantic icon, border, and contrast-verified text.
 */
export function KnotFeedbackBanner({
  tone,
  message,
  actionLabel,
  onAction,
}: KnotFeedbackBannerProps) {
  const icon: KnotIconName =
    tone === 'error'
      ? 'alert'
      : tone === 'success'
        ? 'check'
        : tone === 'warning'
          ? 'alert'
          : 'info';

  const palette =
    tone === 'error'
      ? { bg: knotTheme.dangerBg, border: knotTheme.dangerBorder, fg: knotTheme.danger }
      : tone === 'success'
        ? { bg: knotTheme.successBg, border: knotTheme.successBorder, fg: knotTheme.success }
        : tone === 'warning'
          ? { bg: knotTheme.warningBg, border: knotTheme.warningBorder, fg: knotTheme.warning }
          : { bg: knotTheme.plumTint, border: knotTheme.borderStrong, fg: knotTheme.plumDeep };

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}>
      <KnotIcon name={icon} size={16} color={palette.fg} />
      <Text style={[styles.bannerText, { color: palette.fg }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          hitSlop={knotHitSlop}
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.bannerAction, pressed && { opacity: 0.7 }]}>
          <Text style={[styles.bannerActionText, { color: palette.fg }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btnBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: knotSpace.sm,
    borderRadius: knotRadius.md,
    overflow: 'hidden',
  },
  btnStandard: {
    minHeight: knotTouchTargetMin,
    paddingHorizontal: knotSpace.lg,
    paddingVertical: 13,
  },
  btnCompact: {
    minHeight: 40,
    paddingHorizontal: knotSpace.md,
    paddingVertical: 9,
  },
  btnPrimary: {
    backgroundColor: knotTheme.plum,
  },
  btnAccent: {
    backgroundColor: knotTheme.coralButton,
  },
  btnSecondary: {
    backgroundColor: knotTheme.surface,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
  },
  btnDanger: {
    backgroundColor: knotTheme.dangerBg,
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
  },
  btnGhost: {
    backgroundColor: knotTheme.surfaceMuted,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  btnPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.98 }],
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  btnTextCompact: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  cardBase: {
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xl,
    padding: knotSpace.lg + 2,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: knotSpace.md,
  },
  cardTinted: {
    backgroundColor: knotTheme.coralTint,
    borderColor: knotTheme.coralSoftBorder,
  },
  emptyCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xl,
    padding: knotSpace.xxl,
    borderWidth: 1,
    borderColor: knotTheme.border,
    alignItems: 'center',
    gap: knotSpace.sm,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: knotRadius.pill,
    backgroundColor: knotTheme.coralTint,
    borderWidth: 1,
    borderColor: knotTheme.coralSoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: knotSpace.xs,
  },
  emptyTitle: {
    ...knotTypography.section,
    color: knotTheme.plumDeep,
    textAlign: 'center',
  },
  emptyDescription: {
    ...knotTypography.bodyCompact,
    color: knotTheme.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  emptyAction: {
    marginTop: knotSpace.xs,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: knotSpace.sm,
    borderRadius: knotRadius.md,
    borderWidth: 1,
    paddingHorizontal: knotSpace.md,
    paddingVertical: 10,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  bannerAction: {
    paddingHorizontal: knotSpace.sm,
    paddingVertical: 4,
    borderRadius: knotRadius.sm,
    backgroundColor: knotTheme.surface,
  },
  bannerActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
