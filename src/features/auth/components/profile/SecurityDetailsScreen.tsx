import { useUser } from '@clerk/expo';
import { useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';

import { OtpCodeInput } from '../OtpCodeInput';
import { extractThrownClerkError } from '../authShared';
import { knotTheme } from '@/lib/theme';
import { ProfileShell } from './ProfileShell';
import { profileStyles } from './profileStyles';

const OTP_LENGTH = 6;

/**
 * Custom password and two-factor authenticator (TOTP + backup codes) screen.
 */
export function SecurityDetailsScreen() {
  const { user } = useUser();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [mfaStatus, setMfaStatus] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [isMfaBusy, setIsMfaBusy] = useState(false);

  const handleUpdatePassword = async () => {
    if (!user) return;
    if (!newPassword) {
      setPasswordError('Enter a new password.');
      return;
    }
    setPasswordError(null);
    setPasswordStatus(null);
    setIsSavingPassword(true);
    try {
      await user.updatePassword({
        ...(user.passwordEnabled ? { currentPassword } : {}),
        newPassword,
        signOutOfOtherSessions: signOutOthers,
      });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordStatus('Password updated.');
    } catch (err) {
      setPasswordError(extractThrownClerkError(err, 'Unable to update password.'));
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleRemovePassword = () => {
    if (!user) return;
    Alert.alert('Remove password?', 'You will only be able to sign in with your other methods.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setPasswordError(null);
          setPasswordStatus(null);
          setIsSavingPassword(true);
          try {
            await user.removePassword({ currentPassword: currentPassword || undefined });
            setCurrentPassword('');
            setPasswordStatus('Password removed.');
          } catch (err) {
            setPasswordError(extractThrownClerkError(err, 'Unable to remove password.'));
          } finally {
            setIsSavingPassword(false);
          }
        },
      },
    ]);
  };

  const handleStartTotp = async () => {
    if (!user) return;
    setMfaError(null);
    setMfaStatus(null);
    setIsMfaBusy(true);
    try {
      const totp = await user.createTOTP();
      setTotpSecret(totp.secret ?? null);
      setTotpUri(totp.uri ?? null);
      setTotpCode('');
    } catch (err) {
      setMfaError(extractThrownClerkError(err, 'Unable to start authenticator setup.'));
    } finally {
      setIsMfaBusy(false);
    }
  };

  const handleVerifyTotp = async () => {
    if (!user) return;
    if (totpCode.length < OTP_LENGTH) {
      setMfaError(`Enter the ${OTP_LENGTH}-digit authenticator code.`);
      return;
    }
    setMfaError(null);
    setMfaStatus(null);
    setIsMfaBusy(true);
    try {
      const verified = await user.verifyTOTP({ code: totpCode });
      setTotpSecret(null);
      setTotpUri(null);
      setTotpCode('');
      if (verified.backupCodes?.length) {
        setBackupCodes(verified.backupCodes);
      }
      setMfaStatus('Authenticator app enabled.');
    } catch (err) {
      setMfaError(extractThrownClerkError(err, 'Invalid authenticator code.'));
    } finally {
      setIsMfaBusy(false);
    }
  };

  const handleDisableTotp = () => {
    if (!user) return;
    Alert.alert('Disable two-factor app?', 'This removes authenticator app verification from your account.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disable',
        style: 'destructive',
        onPress: async () => {
          setMfaError(null);
          setMfaStatus(null);
          setIsMfaBusy(true);
          try {
            await user.disableTOTP();
            setBackupCodes([]);
            setMfaStatus('Authenticator app disabled.');
          } catch (err) {
            setMfaError(extractThrownClerkError(err, 'Unable to disable authenticator app.'));
          } finally {
            setIsMfaBusy(false);
          }
        },
      },
    ]);
  };

  const handleRegenerateBackupCodes = async () => {
    if (!user) return;
    setMfaError(null);
    setMfaStatus(null);
    setIsMfaBusy(true);
    try {
      const result = await user.createBackupCode();
      setBackupCodes(result.codes);
      setMfaStatus('New backup codes generated. Save them somewhere safe.');
    } catch (err) {
      setMfaError(extractThrownClerkError(err, 'Unable to generate backup codes.'));
    } finally {
      setIsMfaBusy(false);
    }
  };

  return (
    <ProfileShell title="Password & 2FA">
      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>
          {user?.passwordEnabled ? 'Change password' : 'Set a password'}
        </Text>

        {user?.passwordEnabled ? (
          <TextInput
            style={profileStyles.input}
            secureTextEntry
            placeholder="Current password"
            placeholderTextColor={knotTheme.textMuted}
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
        ) : null}

        <TextInput
          style={profileStyles.input}
          secureTextEntry
          placeholder="New password"
          placeholderTextColor={knotTheme.textMuted}
          value={newPassword}
          onChangeText={setNewPassword}
        />

        <View style={profileStyles.itemRow}>
          <Text style={profileStyles.mutedText}>Sign out other devices</Text>
          <Switch value={signOutOthers} onValueChange={setSignOutOthers} />
        </View>

        {passwordError ? <Text style={profileStyles.errorText}>{passwordError}</Text> : null}
        {passwordStatus ? <Text style={profileStyles.statusText}>{passwordStatus}</Text> : null}

        <Pressable
          style={[profileStyles.primaryButton, isSavingPassword && profileStyles.disabledButton]}
          disabled={isSavingPassword}
          onPress={handleUpdatePassword}>
          <Text style={profileStyles.primaryButtonText}>
            {isSavingPassword ? 'Updating...' : 'Update password'}
          </Text>
        </Pressable>

        {user?.passwordEnabled ? (
          <Pressable
            style={[profileStyles.dangerButton, isSavingPassword && profileStyles.disabledButton]}
            disabled={isSavingPassword}
            onPress={handleRemovePassword}>
            <Text style={profileStyles.dangerButtonText}>Remove password</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={profileStyles.card}>
        <View style={profileStyles.itemRow}>
          <Text style={profileStyles.sectionTitle}>Authenticator app (2FA)</Text>
          <Text
            style={[
              profileStyles.badge,
              user?.totpEnabled ? profileStyles.badgeSuccess : profileStyles.badgeNeutral,
            ]}>
            {user?.totpEnabled ? 'Enabled' : 'Off'}
          </Text>
        </View>

        {!user?.totpEnabled && !totpSecret ? (
          <>
            <Text style={profileStyles.mutedText}>
              Add an extra layer of security with an authenticator app (requires Authenticator MFA
              enabled in your Clerk Dashboard).
            </Text>
            <Pressable
              style={[profileStyles.primaryButton, isMfaBusy && profileStyles.disabledButton]}
              disabled={isMfaBusy}
              onPress={handleStartTotp}>
              <Text style={profileStyles.primaryButtonText}>Set up authenticator app</Text>
            </Pressable>
          </>
        ) : null}

        {totpSecret ? (
          <View style={{ gap: 10 }}>
            <Text style={profileStyles.mutedText}>
              Add this setup key to your authenticator app, then enter the 6-digit code below:
            </Text>
            <View style={profileStyles.itemCard}>
              <Text selectable style={{ fontSize: 14, fontWeight: '700', color: knotTheme.textPrimary }}>
                {totpSecret}
              </Text>
              {totpUri ? (
                <Text selectable style={{ fontSize: 11, color: knotTheme.textSecondary }}>
                  {totpUri}
                </Text>
              ) : null}
            </View>
            <OtpCodeInput
              value={totpCode}
              onChangeText={setTotpCode}
              length={OTP_LENGTH}
              hasError={Boolean(mfaError)}
              editable={!isMfaBusy}
            />
            <View style={profileStyles.inlineActions}>
              <Pressable
                style={[
                  profileStyles.primaryButton,
                  { flex: 1 },
                  (isMfaBusy || totpCode.length < OTP_LENGTH) && profileStyles.disabledButton,
                ]}
                disabled={isMfaBusy || totpCode.length < OTP_LENGTH}
                onPress={handleVerifyTotp}>
                <Text style={profileStyles.primaryButtonText}>Verify &amp; enable</Text>
              </Pressable>
              <Pressable
                style={profileStyles.secondaryButton}
                disabled={isMfaBusy}
                onPress={() => {
                  setTotpSecret(null);
                  setTotpUri(null);
                  setTotpCode('');
                }}>
                <Text style={profileStyles.secondaryButtonText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {user?.totpEnabled ? (
          <View style={{ gap: 10 }}>
            <Pressable
              style={[profileStyles.secondaryButton, isMfaBusy && profileStyles.disabledButton]}
              disabled={isMfaBusy}
              onPress={handleRegenerateBackupCodes}>
              <Text style={profileStyles.secondaryButtonText}>Generate backup codes</Text>
            </Pressable>
            <Pressable
              style={[profileStyles.dangerButton, isMfaBusy && profileStyles.disabledButton]}
              disabled={isMfaBusy}
              onPress={handleDisableTotp}>
              <Text style={profileStyles.dangerButtonText}>Disable authenticator app</Text>
            </Pressable>
          </View>
        ) : null}

        {backupCodes.length > 0 ? (
          <View style={profileStyles.itemCard}>
            <Text style={profileStyles.sectionTitle}>Backup codes</Text>
            <Text selectable style={profileStyles.mutedText}>
              {backupCodes.join('   ')}
            </Text>
          </View>
        ) : null}

        {mfaError ? <Text style={profileStyles.errorText}>{mfaError}</Text> : null}
        {mfaStatus ? <Text style={profileStyles.statusText}>{mfaStatus}</Text> : null}
      </View>
    </ProfileShell>
  );
}
