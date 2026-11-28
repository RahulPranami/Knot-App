import { useAuth, useClerk, useUser } from '@clerk/expo';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { KnotFeedbackBanner } from '@/components/KnotPrimitives';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { scheduleDailyEveningReminder } from '@/lib/notifications';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';
import { UserAvatar } from '../UserAvatar';
import { extractThrownClerkError } from '../authShared';
import { ProfileShell } from './ProfileShell';
import { profileStyles } from './profileStyles';

interface ProfileMenuItem {
  id: string;
  title: string;
  subtitle: string;
  href: Href;
}

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const;

/**
 * Modular Profile & Security hub with live Supabase couple currency, LDR mode, timezone override, and notification setup.
 */
export function ProfileHubScreen() {
  const { userId } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();

  const [isDeleting, setIsDeleting] = useState(false);
  const [timezoneDraft, setTimezoneDraft] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  });
  const [prefMessage, setPrefMessage] = useState<string | null>(null);
  const [prefError, setPrefError] = useState<string | null>(null);

  const primaryEmail = user?.primaryEmailAddress?.emailAddress ?? 'No email set';
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.username ||
    primaryEmail;

  const accountItems: ProfileMenuItem[] = [
    {
      id: 'personal',
      title: 'Personal info',
      subtitle: 'Name, username, profile photo',
      href: '/profile/personal',
    },
    {
      id: 'emails',
      title: 'Email addresses',
      subtitle: `${user?.emailAddresses.length ?? 0} configured`,
      href: '/profile/emails',
    },
    {
      id: 'phones',
      title: 'Phone numbers',
      subtitle: `${user?.phoneNumbers.length ?? 0} configured`,
      href: '/profile/phones',
    },
  ];

  const securityItems: ProfileMenuItem[] = [
    {
      id: 'security',
      title: 'Password & 2FA',
      subtitle: user?.totpEnabled ? 'Authenticator app active' : 'Password and two-factor setup',
      href: '/profile/security',
    },
    {
      id: 'devices',
      title: 'Devices & connections',
      subtitle: 'Active sessions and linked social accounts',
      href: '/profile/devices',
    },
  ];

  const saveTimezone = useMutation({
    mutationFn: async () => {
      if (!userId || !timezoneDraft.trim()) throw new Error('Enter a valid IANA timezone.');
      const { error } = await supabase
        .from('profiles')
        .update({ timezone: timezoneDraft.trim(), updated_at: new Date().toISOString() })
        .eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      setPrefError(null);
      setPrefMessage(`Timezone saved (${timezoneDraft.trim()}).`);
      void queryClient.invalidateQueries({ queryKey: ['couple-connection', userId] });
    },
    onError: (err) => setPrefError(formatSupabaseError(err, 'Could not update timezone.')),
  });

  const updateCouplePrefs = useMutation({
    mutationFn: async (patch: { currency_code?: string; is_long_distance?: boolean }) => {
      if (!coupleState?.couple?.id) throw new Error('Pair account first');
      const { error } = await supabase
        .from('couples')
        .update(patch)
        .eq('id', coupleState.couple.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setPrefError(null);
      setPrefMessage('Shared couple preferences updated.');
      void queryClient.invalidateQueries({ queryKey: ['couple-connection', userId] });
    },
    onError: (err) => setPrefError(formatSupabaseError(err, 'Could not update couple settings.')),
  });

  const handleSignOut = async () => {
    await signOut();
    router.replace('/');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your Knot account and cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!user) return;
            setIsDeleting(true);
            try {
              await user.delete();
              router.replace('/');
            } catch (err) {
              Alert.alert('Delete failed', extractThrownClerkError(err, 'Unable to delete account.'));
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ],
    );
  };

  const renderGroup = (label: string, items: ProfileMenuItem[]) => (
    <>
      <Text style={profileStyles.sectionLabel}>{label}</Text>
      <View style={styles.menuCard}>
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 ? <View style={styles.divider} /> : null}
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: knotTheme.surfaceMuted }]}
              onPress={() => router.push(item.href)}>
              <View style={styles.menuCopy}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
              </View>
              <KnotIcon name="chevron-right" size={16} color={knotTheme.textMuted} />
            </Pressable>
          </Fragment>
        ))}
      </View>
    </>
  );

  const activeCurrency = coupleState?.couple?.currency_code ?? 'INR';
  const isLdr = Boolean(coupleState?.couple?.is_long_distance);

  return (
    <ProfileShell title="Profile & account">
      <View style={profileStyles.card}>
        <View style={styles.identityRow}>
          <UserAvatar
            imageUrl={user?.imageUrl}
            hasImage={user?.hasImage}
            displayName={displayName}
            size={60}
          />
          <View style={styles.identityMeta}>
            <Text style={styles.nameText}>{displayName}</Text>
            <Text style={profileStyles.mutedText}>{primaryEmail}</Text>
            {userId ? (
              <Text style={styles.idText} numberOfLines={1} ellipsizeMode="middle">
                {userId}
              </Text>
            ) : null}
          </View>
        </View>
      </View>

      {renderGroup('Account', accountItems)}
      {renderGroup('Security', securityItems)}

      <Text style={profileStyles.sectionLabel}>Knot preferences</Text>
      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Timezone override</Text>
        <TextInput
          style={profileStyles.input}
          placeholder="IANA timezone (e.g., Asia/Kolkata)"
          placeholderTextColor={knotTheme.textMuted}
          value={timezoneDraft}
          onChangeText={setTimezoneDraft}
        />
        <Pressable
          style={profileStyles.secondaryButton}
          disabled={saveTimezone.isPending}
          onPress={() => void saveTimezone.mutate()}>
          <Text style={profileStyles.secondaryButtonText}>
            {saveTimezone.isPending ? 'Saving...' : 'Save timezone'}
          </Text>
        </Pressable>

        {coupleState?.couple ? (
          <>
            <Text style={profileStyles.sectionTitle}>Finance currency ({activeCurrency})</Text>
            <View style={profileStyles.inlineActions}>
              {CURRENCIES.map((code) => {
                const active = activeCurrency === code;
                return (
                  <Pressable
                    key={code}
                    style={[profileStyles.chipButton, active && styles.activeChip]}
                    onPress={() => void updateCouplePrefs.mutate({ currency_code: code })}>
                    <Text style={[profileStyles.chipButtonText, active && styles.activeChipText]}>
                      {code}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.menuTitle}>Long-distance mode</Text>
                <Text style={profileStyles.mutedText}>
                  Shows twin windows and bridge in Bond World
                </Text>
              </View>
              <Switch
                value={isLdr}
                onValueChange={(value) => void updateCouplePrefs.mutate({ is_long_distance: value })}
                trackColor={{ true: knotTheme.plum, false: knotTheme.borderStrong }}
              />
            </View>
          </>
        ) : null}

        <Pressable
          style={profileStyles.secondaryButton}
          onPress={() =>
            void scheduleDailyEveningReminder().then(() =>
              setPrefMessage('21:00 daily streak check-in notification scheduled.'),
            )
          }>
          <Text style={profileStyles.secondaryButtonText}>Schedule 21:00 check-in nudge</Text>
        </Pressable>

        {prefMessage ? <KnotFeedbackBanner tone="success" message={prefMessage} /> : null}
        {prefError ? <KnotFeedbackBanner tone="error" message={prefError} /> : null}
      </View>

      <View style={profileStyles.card}>
        <Pressable style={profileStyles.secondaryButton} onPress={handleSignOut}>
          <Text style={profileStyles.secondaryButtonText}>Sign out</Text>
        </Pressable>

        {user?.deleteSelfEnabled ? (
          <Pressable
            style={[profileStyles.dangerButton, isDeleting && profileStyles.disabledButton]}
            disabled={isDeleting}
            onPress={handleDeleteAccount}>
            <Text style={profileStyles.dangerButtonText}>
              {isDeleting ? 'Deleting...' : 'Delete account'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  identityMeta: {
    flex: 1,
    gap: 2,
  },
  nameText: {
    fontSize: 18,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  idText: {
    fontSize: 12,
    color: knotTheme.textSecondary,
  },
  menuCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: knotTheme.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    minHeight: 52,
    gap: 12,
  },
  menuCopy: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: knotTheme.textPrimary,
  },
  menuSubtitle: {
    fontSize: 13,
    color: knotTheme.textSecondary,
  },
  chevron: {
    fontSize: 22,
    color: knotTheme.textMuted,
    lineHeight: 24,
  },
  divider: {
    height: 1,
    backgroundColor: knotTheme.border,
    marginLeft: 18,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  activeChip: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  activeChipText: {
    color: knotTheme.surface,
  },
});
