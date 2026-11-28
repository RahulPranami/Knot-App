import { useAuth } from '@clerk/expo';
import { useQuery } from '@tanstack/react-query';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KnotIcon } from '@/components/KnotIcon';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';

export default function TabsLayout() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const insets = useSafeAreaInsets();
  const supabase = useSupabaseClient();

  const badgeQuery = useQuery({
    queryKey: ['tabs-unread-badges', userId],
    enabled: Boolean(isLoaded && isSignedIn && userId),
    refetchInterval: 30_000,
    queryFn: async () => {
      if (!userId) return { unreadNotes: 0, pendingSuggestions: 0 };
      const [{ count: unreadNotes }, { count: pendingSuggestions }] = await Promise.all([
        supabase
          .from('love_notes')
          .select('id', { count: 'exact', head: true })
          .eq('to_user', userId)
          .eq('is_read', false),
        supabase
          .from('health_suggestions')
          .select('id', { count: 'exact', head: true })
          .eq('owner_id', userId)
          .eq('status', 'pending'),
      ]);
      return {
        unreadNotes: unreadNotes ?? 0,
        pendingSuggestions: pendingSuggestions ?? 0,
      };
    },
  });

  if (!isLoaded) {
    return null;
  }

  if (!isSignedIn) {
    return <Redirect href="/" />;
  }

  const totalUnread = (badgeQuery.data?.unreadNotes ?? 0) + (badgeQuery.data?.pendingSuggestions ?? 0);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: knotTheme.coralInk,
        tabBarInactiveTintColor: knotTheme.textMuted,
        tabBarStyle: {
          backgroundColor: knotTheme.surface,
          borderTopColor: knotTheme.border,
          borderTopWidth: 1,
          height: 62 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10),
          shadowColor: knotTheme.plumDeep,
          shadowOpacity: 0.06,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: -4 },
          elevation: 8,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          letterSpacing: 0.1,
        },
      }}>
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <KnotIcon name="flame" size={20} color={color} filled={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="connect"
        options={{
          title: 'Connect',
          tabBarIcon: ({ color, focused }) => (
            <KnotIcon name="message" size={20} color={color} filled={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: 'Journal',
          tabBarIcon: ({ color, focused }) => (
            <KnotIcon name="book" size={20} color={color} filled={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ color, focused }) => (
            <KnotIcon name="calendar" size={20} color={color} filled={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarBadge: totalUnread > 0 ? totalUnread : undefined,
          tabBarBadgeStyle: {
            backgroundColor: knotTheme.coralButton,
            color: knotTheme.surface,
            fontSize: 11,
          },
          tabBarIcon: ({ color }) => <KnotIcon name="more" size={20} color={color} />,
        }}
      />
    </Tabs>
  );
}
