import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { knotTheme } from '@/lib/theme';

export interface UserAvatarProps {
  imageUrl?: string | null;
  hasImage?: boolean;
  displayName: string;
  size?: number;
}

/**
 * Renders the signed-in user's image or fallback initials circle.
 */
export function UserAvatar({ imageUrl, hasImage, displayName, size = 40 }: UserAvatarProps) {
  const initials = displayName.trim().slice(0, 2).toUpperCase() || 'U';
  const radius = size / 2;

  if (hasImage && imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={{ width: size, height: size, borderRadius: radius }}
        contentFit="cover"
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: radius },
      ]}>
      <Text style={[styles.initials, { fontSize: Math.round(size * 0.38) }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: knotTheme.plum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: knotTheme.surface,
    fontWeight: '700',
  },
});
