import { Platform } from 'react-native';

/**
 * Canonical Knot brand tokens matching knot-expo-assets-v3 with WCAG AA (>=4.5:1) contrast compliance.
 * Includes calibrated spacing (4/8dp rhythm), radii, typography roles, and elevation tokens.
 */
export const knotTheme = {
  coral: '#E36064',
  coralLight: '#EE696B',
  coralInk: '#B83238',
  coralButton: '#C94449',
  coralTint: '#FFF0F2',
  coralSoftBorder: '#FAD1D6',
  plum: '#79354C',
  plumDeep: '#55273D',
  plumTint: '#F7EEF2',
  plumDarkSurface: '#1A0E15',
  background: '#FFF8F9',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#FDF4F6',
  surfaceWarm: '#FFFDFD',
  border: '#EEDCE2',
  borderStrong: '#DFBAC7',
  textPrimary: '#24111A',
  textSecondary: '#654B57',
  textMuted: '#6F5561',
  danger: '#C81E1E',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FCA5A5',
  success: '#065F46',
  successBg: '#D1FAE5',
  successBorder: '#A7F3D0',
  warning: '#92400E',
  warningBg: '#FEF3C7',
  warningBorder: '#FDE68A',
  info: '#1E40AF',
  infoBg: '#EFF6FF',
  scrim: 'rgba(26, 14, 21, 0.42)',
  scrimStrong: 'rgba(26, 14, 21, 0.85)',
} as const;

export const knotSpace = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const knotRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

export const knotTypography = {
  hero: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800' as const,
    letterSpacing: -0.4,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800' as const,
    letterSpacing: -0.2,
  },
  section: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700' as const,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyCompact: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700' as const,
  },
  caption: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500' as const,
  },
} as const;

export const knotShadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#55273D',
      shadowOpacity: 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    android: {
      elevation: 2,
    },
    default: {
      shadowColor: '#55273D',
      shadowOpacity: 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
  }),
  hero: Platform.select({
    ios: {
      shadowColor: '#55273D',
      shadowOpacity: 0.1,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
    },
    android: {
      elevation: 4,
    },
    default: {
      shadowColor: '#55273D',
      shadowOpacity: 0.1,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
    },
  }),
} as const;

export const knotTouchTargetMin = Platform.select({ ios: 44, android: 48, default: 44 });
export const knotHitSlop = { top: 10, bottom: 10, left: 10, right: 10 } as const;
export const knotTabularNumbers = { fontVariant: ['tabular-nums' as const] } as const;
