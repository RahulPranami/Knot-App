import { ClerkProvider, useAuth, useUser } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useKnotNotificationsSetup } from '@/lib/notifications';
import { queryClient } from '@/lib/queryClient';
import { SupabaseProvider, useSupabaseClient } from '@/lib/supabase';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

if (!publishableKey) {
  throw new Error('Add your Clerk Publishable Key to the .env file');
}

function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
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
      .then(() => {});
  }, [avatarUrl, displayName, isSignedIn, supabase, userId]);

  useEffect(() => {
    if (!isSignedIn || !userId) return;
    const channel = supabase
      .channel(`knot-couple-root-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couple_members' },
        () => {
          void rq.invalidateQueries({ queryKey: ['couple-connection', userId] });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [isSignedIn, rq, supabase, userId]);

  return null;
}

export default function RootLayout() {
  return (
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
  );
}
