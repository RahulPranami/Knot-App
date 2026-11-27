import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { knotTheme } from '@/lib/theme';

const VAULT_LOCK_KEY = 'knot_vault_biometric_lock';

export interface BiometricVaultGateProps {
  vaultTitle: string;
  children: ReactNode;
}

/**
 * Opt-in Biometric / Device Passcode gate protecting Private Journal & Health Vault (PRD §4.2).
 */
export function BiometricVaultGate({ vaultTitle, children }: BiometricVaultGateProps) {
  const [lockEnabled, setLockEnabled] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [unlocked, setUnlocked] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const saved = await SecureStore.getItemAsync(VAULT_LOCK_KEY).catch(() => null);
      const enabled = saved === 'true';
      setLockEnabled(enabled);
      setUnlocked(!enabled);
      setIsLoaded(true);
    })();
  }, []);

  const promptUnlock = async () => {
    setAuthError(null);
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) {
      setUnlocked(true);
      setAuthError('Device has no fingerprint/PIN enrolled; unlocked cleanly.');
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: `Unlock ${vaultTitle}`,
      fallbackLabel: 'Use passcode',
    });
    if (result.success) {
      setUnlocked(true);
    } else {
      setAuthError('Authentication cancelled.');
    }
  };

  const toggleLock = async (next: boolean) => {
    await SecureStore.setItemAsync(VAULT_LOCK_KEY, next ? 'true' : 'false').catch(() => {});
    setLockEnabled(next);
    if (!next) {
      setUnlocked(true);
    }
  };

  if (!isLoaded) {
    return null;
  }

  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <View style={styles.bannerLeft}>
          <KnotIcon name={lockEnabled ? 'lock' : 'shield'} size={15} color={knotTheme.plum} />
          <View>
            <Text style={styles.bannerTitle}>Biometric vault lock</Text>
            <Text style={styles.bannerSub}>
              {lockEnabled ? 'Required to open Health & Private Journal' : 'Tap to require fingerprint / PIN'}
            </Text>
          </View>
        </View>
        <Switch
          value={lockEnabled}
          onValueChange={(next) => void toggleLock(next)}
          trackColor={{ true: knotTheme.plum, false: knotTheme.borderStrong }}
        />
      </View>

      {lockEnabled && !unlocked ? (
        <View style={styles.lockedCard}>
          <KnotIcon name="lock" size={28} color={knotTheme.plum} />
          <Text style={styles.lockedTitle}>{vaultTitle} locked</Text>
          <Text style={styles.lockedSub}>
            Verify your fingerprint, face, or device PIN to view private records.
          </Text>
          {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
          <Pressable style={styles.unlockButton} onPress={() => void promptUnlock()}>
            <Text style={styles.unlockButtonText}>Unlock {vaultTitle}</Text>
          </Pressable>
        </View>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: knotTheme.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  bannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  bannerSub: {
    fontSize: 11,
    color: knotTheme.textSecondary,
  },
  lockedCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    alignItems: 'center',
    gap: 10,
  },
  lockedTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  lockedSub: {
    fontSize: 13,
    textAlign: 'center',
    color: knotTheme.textSecondary,
    lineHeight: 19,
  },
  unlockButton: {
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 4,
  },
  unlockButtonText: {
    color: knotTheme.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12,
    color: knotTheme.danger,
  },
});
