import { useUser } from '@clerk/expo';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { OtpCodeInput } from '../OtpCodeInput';
import { extractThrownClerkError } from '../authShared';
import { knotTheme } from '@/lib/theme';
import { ProfileShell } from './ProfileShell';
import { profileStyles } from './profileStyles';

export interface ContactMethodsSectionProps {
  mode: 'email' | 'phone';
}

const OTP_LENGTH = 6;

/**
 * Unified manager for Clerk email addresses or phone numbers (add, 6-box OTP verify, primary, remove).
 */
export function ContactMethodsSection({ mode }: ContactMethodsSectionProps) {
  const { user } = useUser();

  const [newValue, setNewValue] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isEmail = mode === 'email';
  const items = isEmail ? (user?.emailAddresses ?? []) : (user?.phoneNumbers ?? []);
  const primaryId = isEmail ? user?.primaryEmailAddressId : user?.primaryPhoneNumberId;

  const findItem = (id: string) => items.find((entry) => entry.id === id);

  const handleAdd = async () => {
    if (!user) return;
    const trimmed = newValue.trim();
    if (!trimmed) {
      setError(isEmail ? 'Enter an email address.' : 'Enter a phone number in E.164 format (e.g. +15551234567).');
      return;
    }

    setError(null);
    setStatus(null);
    setIsBusy(true);
    try {
      const created = isEmail
        ? await user.createEmailAddress({ email: trimmed })
        : await user.createPhoneNumber({ phoneNumber: trimmed });

      if ('emailAddress' in created) {
        await created.prepareVerification({ strategy: 'email_code' });
      } else {
        await created.prepareVerification();
      }

      setNewValue('');
      setOtpCode('');
      setVerifyingId(created.id);
      setStatus(`Verification code sent to ${trimmed}.`);
    } catch (err) {
      setError(extractThrownClerkError(err, `Unable to add ${isEmail ? 'email' : 'phone number'}.`));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSendVerification = async (id: string) => {
    const item = findItem(id);
    if (!item) return;
    setError(null);
    setStatus(null);
    setIsBusy(true);
    try {
      if ('emailAddress' in item) {
        await item.prepareVerification({ strategy: 'email_code' });
      } else {
        await item.prepareVerification();
      }
      setOtpCode('');
      setVerifyingId(id);
      setStatus('Verification code sent.');
    } catch (err) {
      setError(extractThrownClerkError(err, 'Unable to send verification code.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!verifyingId) return;
    const item = findItem(verifyingId);
    if (!item) return;

    if (otpCode.length < OTP_LENGTH) {
      setError(`Enter the ${OTP_LENGTH}-digit code.`);
      return;
    }

    setError(null);
    setStatus(null);
    setIsBusy(true);
    try {
      await item.attemptVerification({ code: otpCode });
      setVerifyingId(null);
      setOtpCode('');
      setStatus(`${isEmail ? 'Email' : 'Phone number'} verified.`);
    } catch (err) {
      setError(extractThrownClerkError(err, 'Invalid verification code.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSetPrimary = async (id: string) => {
    if (!user) return;
    setError(null);
    setStatus(null);
    setIsBusy(true);
    try {
      await user.update(isEmail ? { primaryEmailAddressId: id } : { primaryPhoneNumberId: id });
      setStatus(`Primary ${isEmail ? 'email' : 'phone'} updated.`);
    } catch (err) {
      setError(extractThrownClerkError(err, 'Unable to update primary contact.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemove = (id: string, label: string) => {
    Alert.alert(
      `Remove ${isEmail ? 'email' : 'phone number'}?`,
      `Remove ${label} from your account?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const item = findItem(id);
            if (!item) return;
            setError(null);
            setStatus(null);
            setIsBusy(true);
            try {
              await item.destroy();
              if (verifyingId === id) {
                setVerifyingId(null);
                setOtpCode('');
              }
              setStatus('Removed.');
            } catch (err) {
              setError(extractThrownClerkError(err, 'Unable to remove item.'));
            } finally {
              setIsBusy(false);
            }
          },
        },
      ],
    );
  };

  return (
    <ProfileShell title={isEmail ? 'Email addresses' : 'Phone numbers'}>
      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>
          {isEmail ? 'Your email addresses' : 'Your phone numbers'}
        </Text>

        {items.length === 0 ? (
          <Text style={profileStyles.mutedText}>
            No {isEmail ? 'email addresses' : 'phone numbers'} added yet.
          </Text>
        ) : null}

        {items.map((item) => {
          const label = 'emailAddress' in item ? item.emailAddress : item.phoneNumber;
          const isPrimary = item.id === primaryId;
          const isVerified = item.verification?.status === 'verified';

          return (
            <View key={item.id} style={profileStyles.itemCard}>
              <Text style={profileStyles.sectionTitle}>{label}</Text>
              <View style={profileStyles.badgeRow}>
                {isPrimary ? (
                  <Text style={[profileStyles.badge, profileStyles.badgeNeutral]}>Primary</Text>
                ) : null}
                <Text
                  style={[
                    profileStyles.badge,
                    isVerified ? profileStyles.badgeSuccess : profileStyles.badgeWarning,
                  ]}>
                  {isVerified ? 'Verified' : 'Unverified'}
                </Text>
              </View>

              <View style={profileStyles.inlineActions}>
                {!isVerified ? (
                  <Pressable
                    style={profileStyles.chipButton}
                    disabled={isBusy}
                    onPress={() => handleSendVerification(item.id)}>
                    <Text style={profileStyles.chipButtonText}>Verify</Text>
                  </Pressable>
                ) : null}

                {isVerified && !isPrimary ? (
                  <Pressable
                    style={profileStyles.chipButton}
                    disabled={isBusy}
                    onPress={() => handleSetPrimary(item.id)}>
                    <Text style={profileStyles.chipButtonText}>Make primary</Text>
                  </Pressable>
                ) : null}

                {!isPrimary ? (
                  <Pressable
                    style={profileStyles.chipDangerButton}
                    disabled={isBusy}
                    onPress={() => handleRemove(item.id, label)}>
                    <Text style={profileStyles.chipDangerText}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {verifyingId ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.sectionTitle}>Enter 6-digit verification code</Text>
          <OtpCodeInput
            value={otpCode}
            onChangeText={setOtpCode}
            length={OTP_LENGTH}
            hasError={Boolean(error)}
            editable={!isBusy}
          />
          <View style={profileStyles.inlineActions}>
            <Pressable
              style={[
                profileStyles.primaryButton,
                { flex: 1 },
                (isBusy || otpCode.length < OTP_LENGTH) && profileStyles.disabledButton,
              ]}
              disabled={isBusy || otpCode.length < OTP_LENGTH}
              onPress={handleVerifyCode}>
              <Text style={profileStyles.primaryButtonText}>{isBusy ? 'Verifying...' : 'Verify'}</Text>
            </Pressable>
            <Pressable
              style={profileStyles.secondaryButton}
              disabled={isBusy}
              onPress={() => {
                setVerifyingId(null);
                setOtpCode('');
              }}>
              <Text style={profileStyles.secondaryButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>
          {isEmail ? 'Add email address' : 'Add phone number'}
        </Text>

        <TextInput
          style={profileStyles.input}
          autoCapitalize="none"
          keyboardType={isEmail ? 'email-address' : 'phone-pad'}
          placeholder={isEmail ? 'name@example.com' : '+15551234567'}
          placeholderTextColor={knotTheme.textMuted}
          value={newValue}
          onChangeText={setNewValue}
        />

        {error ? <Text style={profileStyles.errorText}>{error}</Text> : null}
        {status ? <Text style={profileStyles.statusText}>{status}</Text> : null}

        <Pressable
          style={[profileStyles.primaryButton, isBusy && profileStyles.disabledButton]}
          disabled={isBusy}
          onPress={handleAdd}>
          <Text style={profileStyles.primaryButtonText}>
            {isBusy ? 'Sending code...' : `Add ${isEmail ? 'email' : 'phone'}`}
          </Text>
        </Pressable>
      </View>
    </ProfileShell>
  );
}
