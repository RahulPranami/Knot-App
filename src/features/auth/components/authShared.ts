import { StyleSheet } from 'react-native';

import { knotRadius, knotShadow, knotTheme, knotTouchTargetMin } from '@/lib/theme';

export interface ClerkErrorLike {
  message: string;
  longMessage?: string;
}

/**
 * Extracts a user-facing message from a Clerk error object.
 */
export function getClerkErrorMessage(error: ClerkErrorLike | null | undefined): string | null {
  if (!error) return null;
  return error.longMessage ?? error.message;
}

/**
 * Extracts a readable message from a thrown Clerk SDK error object.
 */
export function extractThrownClerkError(err: unknown, fallback: string): string {
  const clerkErr = err as {
    message?: string;
    longMessage?: string;
    errors?: ClerkErrorLike[];
  };
  return (
    getClerkErrorMessage(clerkErr?.errors?.[0]) ??
    clerkErr?.longMessage ??
    clerkErr?.message ??
    fallback
  );
}

export const authStyles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xxl,
    padding: 22,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
    ...knotShadow.card,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: knotTheme.plumDeep,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: knotTheme.textSecondary,
    marginBottom: 4,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: knotRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surfaceMuted,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: knotRadius.md,
    backgroundColor: knotTheme.surfaceMuted,
    minHeight: 48,
    paddingLeft: 14,
    paddingRight: 6,
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    color: knotTheme.textPrimary,
    paddingVertical: 12,
  },
  eyeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  errorText: {
    color: knotTheme.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryButton: {
    minHeight: knotTouchTargetMin,
    backgroundColor: knotTheme.plum,
    borderRadius: knotRadius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryButtonDisabled: {
    opacity: 0.55,
  },
  primaryButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingVertical: 8,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: knotTheme.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: knotTheme.surface,
  },
  checkboxChecked: {
    borderColor: knotTheme.plum,
    backgroundColor: knotTheme.plum,
  },
  checkboxMark: {
    color: knotTheme.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  footerText: {
    fontSize: 14,
    color: knotTheme.textSecondary,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.coralInk,
  },
});
