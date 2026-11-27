import { StyleSheet } from 'react-native';

import { knotTheme } from '@/lib/theme';

export const profileStyles = StyleSheet.create({
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.textSecondary,
    letterSpacing: 0.2,
    marginBottom: -2,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surfaceMuted,
  },
  primaryButton: {
    backgroundColor: knotTheme.plum,
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surface,
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: knotTheme.plumDeep,
    fontSize: 15,
    fontWeight: '600',
  },
  dangerButton: {
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
    backgroundColor: knotTheme.dangerBg,
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  dangerButtonText: {
    color: knotTheme.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  errorText: {
    color: knotTheme.danger,
    fontSize: 13,
  },
  statusText: {
    color: knotTheme.success,
    fontSize: 13,
    fontWeight: '500',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  badgeNeutral: {
    color: knotTheme.plumDeep,
    backgroundColor: knotTheme.coralTint,
  },
  badgeSuccess: {
    color: knotTheme.success,
    backgroundColor: knotTheme.successBg,
  },
  badgeWarning: {
    color: knotTheme.warning,
    backgroundColor: knotTheme.warningBg,
  },
  itemCard: {
    borderWidth: 1,
    borderColor: knotTheme.border,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    backgroundColor: knotTheme.surfaceMuted,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surface,
  },
  chipButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.plumDeep,
  },
  chipDangerButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
    backgroundColor: knotTheme.dangerBg,
  },
  chipDangerText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.danger,
  },
});
