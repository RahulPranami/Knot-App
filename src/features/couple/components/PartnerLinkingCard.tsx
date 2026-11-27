import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { QrCodeSvg } from '@/components/QrCodeSvg';
import { UserAvatar } from '@/features/auth/components/UserAvatar';
import { knotHitSlop, knotTabularNumbers, knotTheme } from '@/lib/theme';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '../api/useCoupleConnection';

export interface PartnerLinkingCardProps {
  initialCode?: string;
}

/**
 * Displays live couple pairing status, 6-char invite generator, and code redemption form.
 */
export function PartnerLinkingCard({ initialCode }: PartnerLinkingCardProps) {
  const {
    data,
    isLoading,
    error,
    refetch,
    createInvite,
    redeemInvite,
    unlinkPartner,
  } = useCoupleConnection();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [codeInput, setCodeInput] = useState(
    () => (initialCode ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6),
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleGenerateInvite = async () => {
    setActionError(null);
    setStatusMessage(null);
    try {
      const result = await createInvite.mutateAsync();
      setStatusMessage(`Invite code ${result.code} ready for 48 hours.`);
    } catch (err) {
      setActionError(formatSupabaseError(err, 'Could not generate invite code.'));
    }
  };

  const handleShareInvite = async (code: string) => {
    const deepLink = `knot://link?code=${code}`;
    await Share.share({
      message: `Join me on Knot! Open ${deepLink} or enter code ${code} in the app.`,
    });
  };

  const handleRedeemInvite = async () => {
    const normalized = codeInput.trim().toUpperCase();
    if (normalized.length !== 6) {
      setActionError('Enter a 6-character invite code.');
      return;
    }

    setActionError(null);
    setStatusMessage(null);
    try {
      await redeemInvite.mutateAsync(normalized);
      setCodeInput('');
      setStatusMessage('Connected with your partner.');
    } catch (err) {
      setActionError(formatSupabaseError(err, 'Could not redeem invite code.'));
    }
  };

  if (isLoading) {
    return (
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Partner connection</Text>
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={knotTheme.plum} />
          <Text style={styles.mutedText}>Checking Supabase link status...</Text>
        </View>
      </View>
    );
  }

  if (data?.couple) {
    const partnerName = data.partner?.display_name ?? 'Partner connected';
    return (
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.sectionTitle}>Partner connection</Text>
          <Text style={styles.linkedBadge}>Paired</Text>
        </View>

        <View style={styles.partnerRow}>
          <UserAvatar
            imageUrl={data.partner?.avatar_url}
            hasImage={Boolean(data.partner?.avatar_url)}
            displayName={partnerName}
            size={48}
          />
          <View style={styles.partnerMeta}>
            <Text style={styles.partnerName}>{partnerName}</Text>
            <Text style={styles.mutedText}>
              Timezone: {data.partner?.timezone ?? 'UTC'} · Currency: {data.couple.currency_code}
            </Text>
          </View>
        </View>

        <Text style={styles.mutedText}>
          Shared couple workspace, 9 default finance categories, and 17 health permission sections
          are ready.
        </Text>

        <Pressable
          style={[styles.unlinkButton, unlinkPartner.isPending && styles.disabledButton]}
          disabled={unlinkPartner.isPending}
          onPress={() =>
            Alert.alert(
              'Unlink partner?',
              `Leave your shared space with ${partnerName}? You can link again later with a new code.`,
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Unlink',
                  style: 'destructive',
                  onPress: () =>
                    void unlinkPartner
                      .mutateAsync()
                      .catch((err) =>
                        setActionError(formatSupabaseError(err, 'Could not unlink account.')),
                      ),
                },
              ],
            )
          }>
          <Text style={styles.unlinkButtonText}>
            {unlinkPartner.isPending ? 'Unlinking...' : 'Unlink partner'}
          </Text>
        </Pressable>
      </View>
    );
  }

  const handleOpenScanner = async () => {
    setActionError(null);
    if (!permission?.granted) {
      const next = await requestPermission();
      if (!next.granted) {
        setActionError('Camera permission is required to scan a partner QR code.');
        return;
      }
    }
    setScannerOpen(true);
  };

  const handleQrScanned = async ({ data: rawData }: { data: string }) => {
    if (!scannerOpen) return;
    const match = rawData.toUpperCase().match(/(?:CODE=)?([A-Z0-9]{6})(?:$|[^A-Z0-9])/);
    const parsedCode = match?.[1] ?? '';
    if (parsedCode.length !== 6) return;
    setScannerOpen(false);
    setCodeInput(parsedCode);
    setActionError(null);
    try {
      await redeemInvite.mutateAsync(parsedCode);
      setCodeInput('');
      setStatusMessage('Connected via QR code.');
    } catch (err) {
      setActionError(formatSupabaseError(err, 'Could not redeem scanned QR code.'));
    }
  };

  const activeCode = data?.activeInvite?.code ?? null;
  const displayedError =
    actionError ?? (error ? formatSupabaseError(error, 'Unable to reach Supabase.') : null);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Partner connection</Text>
        <Text style={styles.unlinkedBadge}>Not linked</Text>
      </View>

      <Text style={styles.mutedText}>
        Generate a single-use 6-character code or QR code (48h expiry), or scan your partner&apos;s.
      </Text>

      {activeCode ? (
        <View style={styles.codeBox}>
          <Text style={styles.codeLabel}>Your invite QR &amp; code</Text>
          <QrCodeSvg value={`knot://link?code=${activeCode}`} size={140} />
          <Text style={styles.codeValue}>{activeCode}</Text>
          <Text style={styles.linkHint}>Deep link: knot://link?code={activeCode}</Text>

          <View style={styles.buttonRow}>
            <Pressable
              style={[styles.primaryButton, styles.flexButton]}
              onPress={() => handleShareInvite(activeCode)}>
              <Text style={styles.primaryButtonText}>Share invite</Text>
            </Pressable>
            <Pressable
              style={[
                styles.secondaryButton,
                createInvite.isPending && styles.disabledButton,
              ]}
              disabled={createInvite.isPending}
              onPress={handleGenerateInvite}>
              <Text style={styles.secondaryButtonText}>
                {createInvite.isPending ? '...' : 'New code'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          style={[styles.primaryButton, createInvite.isPending && styles.disabledButton]}
          disabled={createInvite.isPending}
          onPress={handleGenerateInvite}>
          <Text style={styles.primaryButtonText}>
            {createInvite.isPending ? 'Generating...' : 'Generate 6-char invite code'}
          </Text>
        </Pressable>
      )}

      <View style={styles.divider} />

      <Text style={styles.inputLabel}>Have your partner&apos;s code?</Text>
      <View style={styles.redeemRow}>
        <TextInput
          style={styles.codeInput}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          placeholder="ABC123"
          placeholderTextColor={knotTheme.textMuted}
          value={codeInput}
          onChangeText={(value) =>
            setCodeInput(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
          }
        />
        <Pressable
          style={[
            styles.coralButton,
            (redeemInvite.isPending || codeInput.length !== 6) && styles.disabledButton,
          ]}
          disabled={redeemInvite.isPending || codeInput.length !== 6}
          onPress={handleRedeemInvite}>
          <Text style={styles.coralButtonText}>
            {redeemInvite.isPending ? 'Linking...' : 'Connect'}
          </Text>
        </Pressable>
      </View>

      <Pressable style={styles.scanQrButton} onPress={() => void handleOpenScanner()}>
        <KnotIcon name="qr" size={16} color={knotTheme.plumDeep} />
        <Text style={styles.scanQrText}>Scan partner&apos;s QR code</Text>
      </Pressable>

      <Modal visible={scannerOpen} animationType="slide" onRequestClose={() => setScannerOpen(false)}>
        <View style={styles.scannerRoot}>
          <CameraView
            style={styles.scannerCamera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={(event) => void handleQrScanned(event)}
          />
          <View style={styles.scannerOverlay}>
            <Text style={styles.scannerTitle}>Scan partner&apos;s Knot QR</Text>
            <Pressable style={styles.scannerCancel} onPress={() => setScannerOpen(false)}>
              <Text style={styles.scannerCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {displayedError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{displayedError}</Text>
          <Pressable
            hitSlop={knotHitSlop}
            accessibilityRole="button"
            style={styles.retryChip}
            onPress={() => void refetch()}>
            <Text style={styles.retryChipText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {statusMessage ? <Text style={styles.statusText}>{statusMessage}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  linkedBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.success,
    backgroundColor: knotTheme.successBg,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  unlinkedBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.plum,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  partnerMeta: {
    flex: 1,
    gap: 2,
  },
  partnerName: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.textPrimary,
  },
  codeBox: {
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 8,
    alignItems: 'center',
  },
  codeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.textSecondary,
    letterSpacing: 0.3,
  },
  codeValue: {
    ...knotTabularNumbers,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 6,
    color: knotTheme.plumDeep,
  },
  linkHint: {
    fontSize: 12,
    color: knotTheme.textSecondary,
  },
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  flexButton: {
    flex: 1,
  },
  primaryButton: {
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surface,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: knotTheme.plumDeep,
    fontSize: 14,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: knotTheme.border,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: knotTheme.plumDeep,
  },
  redeemRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  codeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 3,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surfaceMuted,
  },
  coralButton: {
    backgroundColor: knotTheme.coralButton,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coralButtonText: {
    color: knotTheme.surface,
    fontSize: 15,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.55,
  },
  errorBox: {
    gap: 8,
    backgroundColor: knotTheme.dangerBg,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
  },
  errorText: {
    color: knotTheme.danger,
    fontSize: 12,
    lineHeight: 17,
  },
  retryChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: knotTheme.surface,
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
  },
  retryChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.danger,
  },
  statusText: {
    color: knotTheme.success,
    fontSize: 13,
    fontWeight: '500',
  },
  unlinkButton: {
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
    backgroundColor: knotTheme.dangerBg,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  unlinkButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.danger,
  },
  scanQrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 12,
    paddingVertical: 11,
  },
  scanQrText: {
    fontSize: 14,
    fontWeight: '600',
    color: knotTheme.plumDeep,
  },
  scannerRoot: {
    flex: 1,
    backgroundColor: knotTheme.plumDarkSurface,
  },
  scannerCamera: {
    flex: 1,
  },
  scannerOverlay: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 42,
    backgroundColor: knotTheme.surface,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  scannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  scannerCancel: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: knotTheme.surfaceMuted,
  },
  scannerCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: knotTheme.plum,
  },
});
