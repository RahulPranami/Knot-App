import { useClerk, useUser } from '@clerk/expo';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KnotIcon } from '@/components/KnotIcon';
import { KnotLogoMark } from '@/components/KnotLogoMark';
import { UserAvatar } from '@/features/auth/components/UserAvatar';
import { knotHitSlop, knotShadow, knotTheme } from '@/lib/theme';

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
          <KnotLogoMark size={34} />
          <View style={styles.titleStack}>
            <Text style={styles.titleText} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.subtitleText} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <Pressable
          hitSlop={knotHitSlop}
          accessibilityRole="button"
          accessibilityLabel="Open account menu"
          accessibilityState={{ expanded: isMenuOpen }}
          style={({ pressed }) => [styles.avatarButton, pressed && styles.avatarPressed]}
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
              knotShadow.hero,
              { top: insets.top + 58, right: Math.max(insets.right, 16) },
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

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              onPress={handleOpenProfile}>
              <KnotIcon name="shield" size={16} color={knotTheme.plumDeep} />
              <Text style={styles.menuItemText}>Profile &amp; security</Text>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              onPress={handleSignOut}>
              <KnotIcon name="alert" size={16} color={knotTheme.danger} />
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
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 12,
  },
  titleStack: {
    flex: 1,
    gap: 1,
  },
  titleText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: knotTheme.plumDeep,
  },
  subtitleText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.textSecondary,
  },
  avatarButton: {
    borderRadius: 24,
    padding: 2,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surfaceMuted,
  },
  avatarPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: knotTheme.scrim,
  },
  dropdownCard: {
    position: 'absolute',
    width: 240,
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: knotTheme.border,
    overflow: 'hidden',
  },
  dropdownHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: knotTheme.surfaceMuted,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  menuItemPressed: {
    backgroundColor: knotTheme.surfaceMuted,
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
