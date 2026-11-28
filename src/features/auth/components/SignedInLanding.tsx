import { useAuth, useUser } from '@clerk/expo';
import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabHeader } from '@/components/AppTabHeader';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import { useCoupleConnection } from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import { knotTheme } from '@/lib/theme';

export interface SignedInLandingProps {
  initialInviteCode?: string;
}

/**
 * Signed-in gate: routes paired couples into the 5-tab app shell and guides unlinked users through pairing.
 */
export function SignedInLanding({ initialInviteCode }: SignedInLandingProps) {
  const { userId } = useAuth();
  const { user } = useUser();
  const { data, isLoading } = useCoupleConnection();

  if (data?.couple) {
    return <Redirect href="/(tabs)/home" />;
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'bottom', 'left']}>
        <AppTabHeader title="Knot" subtitle="Loading space" />
        <View style={styles.scrollContent}>
          <KnotSkeletonCard lines={3} />
          <KnotSkeletonCard lines={3} />
        </View>
      </SafeAreaView>
    );
  }

  const primaryEmail = user?.primaryEmailAddress?.emailAddress ?? 'No email set';
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.username ||
    primaryEmail;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'bottom', 'left']}>
      <AppTabHeader title="Knot" subtitle="Signed in" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.greeting}>Hello, {displayName}</Text>
          <Text style={styles.emailText}>{primaryEmail}</Text>
          {userId ? (
            <Text style={styles.idText} numberOfLines={1} ellipsizeMode="middle">
              Clerk ID: {userId}
            </Text>
          ) : null}
        </View>

        <PartnerLinkingCard initialCode={initialInviteCode} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: knotTheme.background,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 6,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  emailText: {
    fontSize: 14,
    color: knotTheme.textSecondary,
  },
  idText: {
    fontSize: 12,
    color: knotTheme.textMuted,
    marginTop: 4,
  },
});
