import { useAuth, useClerk, useUser } from '@clerk/expo';
import { type Href, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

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

/**
 * Modular Profile & Security hub with grouped navigation rows ready for future Knot settings.
 */
export function ProfileHubScreen() {
  const { userId } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();

  const [isDeleting, setIsDeleting] = useState(false);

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
            <Pressable style={styles.menuRow} onPress={() => router.push(item.href)}>
              <View style={styles.menuCopy}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </Fragment>
        ))}
      </View>
    </>
  );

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
        <Text style={profileStyles.sectionTitle}>Coming with Supabase</Text>
        <Text style={profileStyles.mutedText}>
          Timezone, partner connection, notification settings, and privacy preferences will plug in
          here next.
        </Text>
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
});
