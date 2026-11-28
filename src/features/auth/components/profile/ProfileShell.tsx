import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KnotIcon } from '@/components/KnotIcon';
import { knotHitSlop, knotTheme } from '@/lib/theme';

export interface ProfileShellProps {
  title: string;
  children: ReactNode;
}

/**
 * Shared safe-area, back header, and keyboard-avoiding scroll shell for profile and module screens.
 */
export function ProfileShell({ title, children }: ProfileShellProps) {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'bottom', 'left']}>
      <View style={styles.headerBar}>
        <Pressable
          hitSlop={knotHitSlop}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <KnotIcon name="chevron-left" size={18} color={knotTheme.plum} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: knotTheme.background,
  },
  flex: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: knotTheme.border,
    backgroundColor: knotTheme.surface,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 8,
    minWidth: 72,
    minHeight: 44,
    borderRadius: 10,
  },
  backPressed: {
    backgroundColor: knotTheme.surfaceMuted,
  },
  backText: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.plum,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: knotTheme.plumDeep,
    textAlign: 'center',
  },
  headerSpacer: {
    minWidth: 72,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
    gap: 16,
  },
});
