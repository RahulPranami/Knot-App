import { Show, useAuth } from '@clerk/expo';
import { Link } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import { KnotLogoMark } from '@/components/KnotLogoMark';
import { SignedInLanding } from '@/features/auth/components/SignedInLanding';
import { knotRadius, knotShadow, knotSpace, knotTheme, knotTouchTargetMin } from '@/lib/theme';

const HIGHLIGHTS: { icon: KnotIconName; title: string; subtitle: string }[] = [
  {
    icon: 'flame',
    title: 'Daily rituals & streaks',
    subtitle: 'One honest question each day with locked reveal.',
  },
  {
    icon: 'home',
    title: 'Living Bond World',
    subtitle: 'Your cottage, tree, and shared companion grow together.',
  },
  {
    icon: 'shield',
    title: 'Privacy-first vault',
    subtitle: 'Private journals & granular health sharing enforced by RLS.',
  },
];

export default function HomeScreen() {
  const { isLoaded } = useAuth();

  if (!isLoaded) {
    return (
      <SafeAreaView style={styles.centered} edges={['top', 'right', 'bottom', 'left']}>
        <ActivityIndicator size="large" color={knotTheme.plum} />
      </SafeAreaView>
    );
  }

  return (
    <>
      <Show when="signed-in">
        <SignedInLanding />
      </Show>

      <Show when="signed-out">
        <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'bottom', 'left']}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <View style={[styles.welcomeCard, knotShadow.hero]}>
              <View style={styles.auroraBand} />
              <View style={styles.logoWrap}>
                <KnotLogoMark size={84} animated />
              </View>
              <Text style={styles.eyebrow}>Private space for two</Text>
              <Text style={styles.title}>Knot</Text>
              <Text style={styles.subtitle}>
                Stay close through daily questions, shared plans, calm conflict repair, and a living world built by both of you.
              </Text>

              <View style={styles.highlightsList}>
                {HIGHLIGHTS.map((item) => (
                  <View key={item.title} style={styles.highlightRow}>
                    <View style={styles.highlightIcon}>
                      <KnotIcon name={item.icon} size={17} color={knotTheme.coralInk} />
                    </View>
                    <View style={styles.highlightCopy}>
                      <Text style={styles.highlightTitle}>{item.title}</Text>
                      <Text style={styles.highlightSubtitle}>{item.subtitle}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.actions}>
                <Link href="/(auth)/sign-in" asChild>
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.buttonPressed,
                    ]}>
                    <Text style={styles.primaryButtonText}>Sign in</Text>
                  </Pressable>
                </Link>
                <Link href="/(auth)/sign-up" asChild>
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      pressed && styles.buttonPressed,
                    ]}>
                    <Text style={styles.secondaryButtonText}>Create account</Text>
                  </Pressable>
                </Link>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Show>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: knotTheme.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: knotSpace.xxl,
    backgroundColor: knotTheme.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: knotSpace.xl,
  },
  welcomeCard: {
    width: '100%',
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xxl,
    padding: knotSpace.xxl,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: knotSpace.md,
    overflow: 'hidden',
  },
  auroraBand: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 96,
    backgroundColor: knotTheme.coralTint,
    borderBottomWidth: 1,
    borderBottomColor: knotTheme.border,
  },
  logoWrap: {
    alignItems: 'center',
    marginTop: knotSpace.sm,
    marginBottom: knotSpace.xs,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: knotTheme.coralInk,
    textAlign: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: knotTheme.plumDeep,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: knotTheme.textSecondary,
    textAlign: 'center',
    marginBottom: knotSpace.xs,
  },
  highlightsList: {
    gap: 10,
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: knotRadius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  highlightIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: knotTheme.coralTint,
    borderWidth: 1,
    borderColor: knotTheme.coralSoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightCopy: {
    flex: 1,
    gap: 1,
  },
  highlightTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  highlightSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: knotTheme.textSecondary,
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: knotSpace.xs,
  },
  primaryButton: {
    width: '100%',
    minHeight: knotTouchTargetMin,
    backgroundColor: knotTheme.plum,
    borderRadius: knotRadius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    width: '100%',
    minHeight: knotTouchTargetMin,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: knotTheme.plumDeep,
    fontSize: 16,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
});
