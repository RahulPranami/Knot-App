import { useClerk, useUser } from '@clerk/expo';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KnotLogoMark } from '@/components/KnotLogoMark';
import { UserAvatar } from '@/features/auth/components/UserAvatar';
import { knotTheme } from '@/lib/theme';

export interface AppTabHeaderProps {
  title: string;
  subtitle?: string;
}

/**
 * Shared top bar with Knot branding, screen title, and top-right avatar dropdown menu.
 */
export function AppTabHeader({ title, subtitle }: AppTabHeaderProps) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const primaryEmail = user?.primaryEmailAddress?.emailAddress ?? 'No email set';
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.username ||
    primaryEmail;

  const handleOpenProfile = () => {
    setIsMenuOpen(false);
    router.push('/profile/hub');
  };

  const handleSignOut = async () => {
    setIsMenuOpen(false);
    await signOut();
  };

  return (
    <>
      <View style={styles.topBar}>
        <View style={styles.brandGroup}>
          <KnotLogoMark size={32} />
          <View>
            <Text style={styles.titleText}>{title}</Text>
            {subtitle ? <Text style={styles.subtitleText}>{subtitle}</Text> : null}
          </View>
        </View>

        <Pressable
          style={styles.avatarButton}
          accessibilityLabel="Open account menu"
          onPress={() => setIsMenuOpen(true)}>
          <UserAvatar
            imageUrl={user?.imageUrl}
            hasImage={user?.hasImage}
            displayName={displayName}
            size={38}
          />
        </Pressable>
      </View>

      <Modal
        transparent
        animationType="fade"
        visible={isMenuOpen}
        onRequestClose={() => setIsMenuOpen(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setIsMenuOpen(false)}>
          <Pressable
            style={[
              styles.dropdownCard,
              { top: insets.top + 56, right: Math.max(insets.right, 16) },
            ]}
            onPress={() => {}}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.dropdownEmail} numberOfLines={1}>
                {primaryEmail}
              </Text>
            </View>

            <View style={styles.divider} />

            <Pressable style={styles.menuItem} onPress={handleOpenProfile}>
              <Text style={styles.menuItemText}>Profile &amp; security</Text>
            </Pressable>

            <View style={styles.divider} />

            <Pressable style={styles.menuItem} onPress={handleSignOut}>
              <Text style={styles.menuItemDanger}>Sign out</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: knotTheme.border,
    backgroundColor: knotTheme.surface,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleText: {
    fontSize: 20,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  subtitleText: {
    fontSize: 12,
    color: knotTheme.textSecondary,
  },
  avatarButton: {
    borderRadius: 22,
    padding: 2,
    borderWidth: 1.5,
    borderColor: knotTheme.borderStrong,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 14, 21, 0.22)',
  },
  dropdownCard: {
    position: 'absolute',
    width: 228,
    backgroundColor: knotTheme.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
    shadowColor: knotTheme.plumDeep,
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    overflow: 'hidden',
  },
  dropdownHeader: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 2,
  },
  dropdownName: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  dropdownEmail: {
    fontSize: 12,
    color: knotTheme.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: knotTheme.border,
  },
  menuItem: {
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: knotTheme.plumDeep,
  },
  menuItemDanger: {
    fontSize: 14,
    fontWeight: '600',
    color: knotTheme.danger,
  },
});
