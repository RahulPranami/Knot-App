import { ClerkProvider, useAuth, useUser } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { type ErrorBoundaryProps, Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { useKnotNotificationsSetup } from '@/lib/notifications';
import { queryClient } from '@/lib/queryClient';
import { subscribeSharedPostgresChannel } from '@/lib/realtime';
import { SupabaseProvider, useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';

function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Global Expo Router ErrorBoundary preventing hard native crashes on recoverable render/network errors.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaView style={styles.errorSafeArea} edges={['top', 'right', 'bottom', 'left']}>
      <View style={styles.errorCard}>
        <Text style={styles.errorTitle}>Something went wrong</Text>
        <Text style={styles.errorBody}>
          {error?.message || 'Knot ran into an unexpected display error.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.retryButton, pressed && { opacity: 0.88 }]}
          onPress={retry}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

/**
 * Runs once per signed-in session: syncs Clerk profile -> Supabase, manages 1 global couple-link socket, and registers notifications.
 */
function KnotSessionRuntime() {
  const { isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const supabase = useSupabaseClient();
  const rq = useQueryClient();
  const syncedKeyRef = useRef<string | null>(null);

  useKnotNotificationsSetup();

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.username ||
    user?.primaryEmailAddress?.emailAddress ||
    'Knot User';
  const avatarUrl = user?.hasImage ? user.imageUrl : null;

  useEffect(() => {
    if (!isSignedIn || !userId) {
      syncedKeyRef.current = null;
      return;
    }
    const signature = `${userId}|${displayName}|${avatarUrl ?? ''}`;
    if (syncedKeyRef.current === signature) return;
    syncedKeyRef.current = signature;

    void supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          display_name: displayName,
          avatar_url: avatarUrl,
          timezone: getDeviceTimezone(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      )
      .then(
        () => {},
        () => {},
      );
  }, [avatarUrl, displayName, isSignedIn, supabase, userId]);

  useEffect(() => {
    if (!isSignedIn || !userId) return;
    return subscribeSharedPostgresChannel(supabase, `knot-couple-root-${userId}`, (channel) =>
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couple_members' },
        () => {
          void rq.invalidateQueries({ queryKey: ['couple-connection', userId] });
        },
      ),
    );
  }, [isSignedIn, rq, supabase, userId]);

  return null;
}

export default function RootLayout() {
  if (!publishableKey) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.errorSafeArea} edges={['top', 'right', 'bottom', 'left']}>
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Configuration required</Text>
            <Text style={styles.errorBody}>
              Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in the app build environment.
            </Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <GestureHandlerRootView style={styles.rootFlex}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <QueryClientProvider client={queryClient}>
          <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
            <SupabaseProvider>
              <KnotSessionRuntime />
              <Slot />
            </SupabaseProvider>
          </ClerkProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  rootFlex: {
    flex: 1,
  },
  errorSafeArea: {
    flex: 1,
    backgroundColor: knotTheme.background,
    justifyContent: 'center',
    padding: 24,
  },
  errorCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  errorBody: {
    fontSize: 14,
    lineHeight: 20,
    color: knotTheme.textSecondary,
  },
  retryButton: {
    minHeight: 46,
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  retryText: {
    color: knotTheme.surface,
    fontSize: 15,
    fontWeight: '700',
  },
});
