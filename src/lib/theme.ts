/**
 * Canonical Knot brand tokens matching knot-expo-assets-v3 with WCAG AA (>=4.5:1) contrast compliance.
 */
export const knotTheme = {
  coral: '#E36064',
  coralLight: '#EE696B',
  coralInk: '#BE3F44',
  coralButton: '#C94449',
  coralTint: '#FFF1F2',
  plum: '#79354C',
  plumDeep: '#55273D',
  plumDarkSurface: '#1A0E15',
  background: '#FFF9FA',
  surface: '#FFFFFF',
  surfaceMuted: '#FDF6F8',
  border: '#EEDCE2',
  borderStrong: '#E2C3CE',
  textPrimary: '#24111A',
  textSecondary: '#6B525D',
  textMuted: '#735A66',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FCA5A5',
  success: '#065F46',
  successBg: '#D1FAE5',
  warning: '#92400E',
  warningBg: '#FEF3C7',
} as const;

export const knotHitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;
export const knotTabularNumbers = { fontVariant: ['tabular-nums' as const] } as const;
