import { StyleSheet } from 'react-native';

import { knotTheme } from '@/lib/theme';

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
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
    color: knotTheme.plumDeep,
  },
  subtitle: {
    fontSize: 14,
    color: knotTheme.textSecondary,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surfaceMuted,
  },
  errorText: {
    color: knotTheme.danger,
    fontSize: 14,
  },
  primaryButton: {
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 16,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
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
    fontWeight: '600',
    color: knotTheme.coral,
  },
});
