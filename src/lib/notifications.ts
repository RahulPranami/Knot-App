import { useAuth } from '@clerk/expo';
import {
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
  DEFAULT_ACTION_IDENTIFIER,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  useLastNotificationResponse,
} from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useSupabaseClient } from './supabase';

try {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Ignore if notifications handler cannot initialize in a restricted runtime.
}

/**
 * Registers device notifications, stores Expo push token once per login, and deep-links taps safely.
 */
export function useKnotNotificationsSetup() {
  const { isSignedIn, userId } = useAuth();
  const supabase = useSupabaseClient();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const lastResponse = useLastNotificationResponse();
  const registeredUserRef = useRef<string | null>(null);
  const handledResponseIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isSignedIn || !userId || registeredUserRef.current === userId) return;
    registeredUserRef.current = userId;

    void (async () => {
      try {
        if (Platform.OS === 'android') {
          await setNotificationChannelAsync('knot-default', {
            name: 'Knot Daily & Plans',
            importance: AndroidImportance.DEFAULT,
          });
        }

        const perms = await getPermissionsAsync();
        let status = perms.status;
        if (status !== 'granted') {
          const req = await requestPermissionsAsync();
          status = req.status;
        }
        if (status !== 'granted') return;

        const token = await getExpoPushTokenAsync();
        if (token.data) {
          await supabase
            .from('profiles')
            .update({ push_token: token.data, updated_at: new Date().toISOString() })
            .eq('id', userId);
        }
      } catch {
        // Local builds or restricted notification environments continue without failing launch.
      }
    })();
  }, [isSignedIn, supabase, userId]);

  useEffect(() => {
    if (!rootNavigationState?.key || !lastResponse) return;
    const responseId = lastResponse.notification.request.identifier;
    if (handledResponseIdRef.current === responseId) return;

    const rawUrl = lastResponse.notification.request.content.data?.url;
    if (
      typeof rawUrl === 'string' &&
      lastResponse.actionIdentifier === DEFAULT_ACTION_IDENTIFIER
    ) {
      const normalized = rawUrl.replace(/^knot:\/\//, '');
      if (normalized.startsWith('/')) {
        handledResponseIdRef.current = responseId;
        try {
          router.push(normalized as '/(tabs)/home');
        } catch {
          // Ignore invalid deep links from stale notifications.
        }
      }
    }
  }, [lastResponse, rootNavigationState?.key, router]);
}

/**
 * Schedules a local Android/iOS evening streak reminder at 21:00 if needed.
 */
export async function scheduleDailyEveningReminder(): Promise<void> {
  try {
    const perms = await getPermissionsAsync();
    if (perms.status !== 'granted') return;
    await cancelAllScheduledNotificationsAsync();
    await scheduleNotificationAsync({
      content: {
        title: "Today's Knot Check-in",
        body: 'Answer today’s question before midnight to keep your couple streak active.',
        data: { url: '/(tabs)/home' },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DAILY,
        hour: 21,
        minute: 0,
      },
    });
  } catch {
    // Never crash caller if OS scheduling fails.
  }
}
