import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { knotHitSlop, knotTheme } from '@/lib/theme';

export interface ProfileShellProps {
  title: string;
  children: ReactNode;
}

/**
 * Shared safe-area, back header, and keyboard-avoiding scroll shell for profile screens.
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
          style={styles.backButton}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Text style={styles.backText}>← Back</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: knotTheme.border,
    backgroundColor: knotTheme.surface,
  },
  backButton: {
    paddingVertical: 10,
    paddingHorizontal: 6,
    minWidth: 64,
    minHeight: 44,
    justifyContent: 'center',
  },
  backText: {
    fontSize: 15,
    fontWeight: '600',
    color: knotTheme.plum,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: knotTheme.plumDeep,
    textAlign: 'center',
  },
  headerSpacer: {
    minWidth: 64,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
});
