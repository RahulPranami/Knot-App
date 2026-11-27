import { Show, useAuth } from '@clerk/expo';
import { Link } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KnotLogoMark } from '@/components/KnotLogoMark';
import { SignedInLanding } from '@/features/auth/components/SignedInLanding';
import { knotTheme } from '@/lib/theme';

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
        <SafeAreaView style={styles.centered} edges={['top', 'right', 'bottom', 'left']}>
          <View style={styles.welcomeCard}>
            <View style={styles.logoWrap}>
              <KnotLogoMark size={84} animated />
            </View>
            <Text style={styles.title}>Knot</Text>
            <Text style={styles.subtitle}>
              A private space for the two of you. Sign in or create an account to get started.
            </Text>
            <View style={styles.actions}>
              <Link href="/(auth)/sign-in" asChild>
                <Pressable style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Sign in</Text>
                </Pressable>
              </Link>
              <Link href="/(auth)/sign-up" asChild>
                <Pressable style={styles.secondaryButton}>
                  <Text style={styles.secondaryButtonText}>Create account</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </SafeAreaView>
      </Show>
    </>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: knotTheme.background,
  },
  welcomeCard: {
    width: '100%',
    backgroundColor: knotTheme.surface,
    borderRadius: 22,
    padding: 26,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: knotTheme.plumDeep,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: knotTheme.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  actions: {
    width: '100%',
    gap: 12,
  },
  primaryButton: {
    width: '100%',
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    width: '100%',
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: knotTheme.plumDeep,
    fontSize: 16,
    fontWeight: '600',
  },
});
