import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { knotTheme } from '@/lib/theme';

export interface KnotSkeletonCardProps {
  lines?: number;
  height?: number;
}

/**
 * Calibrated skeleton card matching Knot surface cards and honoring OS Reduce Motion settings.
 */
export function KnotSkeletonCard({ lines = 2, height }: KnotSkeletonCardProps) {
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(0.85);

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 0.85;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.48, { duration: 760, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View style={[styles.card, height ? { minHeight: height } : null]}>
      <Animated.View style={[styles.barWide, animStyle]} />
      {Array.from({ length: Math.max(0, lines - 1) }).map((_, i) => (
        <Animated.View
          key={i}
          style={[styles.barShort, i === lines - 2 ? { width: '58%' } : null, animStyle]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 10,
  },
  barWide: {
    height: 15,
    width: '74%',
    borderRadius: 8,
    backgroundColor: knotTheme.border,
  },
  barShort: {
    height: 12,
    width: '90%',
    borderRadius: 6,
    backgroundColor: knotTheme.surfaceMuted,
  },
});
