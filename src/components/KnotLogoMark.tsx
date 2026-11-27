import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { knotTheme } from '@/lib/theme';

export interface KnotLogoMarkProps {
  size?: number;
  animated?: boolean;
}

const staticIcon = require('../../assets/images/icon.png');
const animatedLogo = require('../../assets/branding/animated/knot-logo-animated.gif');

/**
 * Renders Knot's official brand emblem from knot-expo-assets-v3.
 */
export function KnotLogoMark({ size = 40, animated = false }: KnotLogoMarkProps) {
  const radius = Math.round(size * 0.24);
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: radius }]}>
      <Image
        source={animated ? animatedLogo : staticIcon}
        style={{ width: size, height: size, borderRadius: radius }}
        contentFit="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: knotTheme.surface,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
});
