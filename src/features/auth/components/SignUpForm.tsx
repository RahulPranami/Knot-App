import { useSignUp } from '@clerk/expo';
import { type Href, Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { knotHitSlop, knotTheme } from '@/lib/theme';
import { AuthScreenShell } from './AuthScreenShell';
import { OtpCodeInput } from './OtpCodeInput';
import { authStyles, getClerkErrorMessage } from './authShared';

type SignUpStep = 'form' | 'verify_email' | 'verify_phone' | 'missing_fields';

const OTP_LENGTH = 6;
const SUPPORTED_MISSING_FIELDS = new Set([
  'first_name',
  'last_name',
  'username',
  'phone_number',
  'legal_accepted',
]);

/**
 * Custom email/password sign-up flow with 6-box OTP verification and missing-field completion.
 */
export function SignUpForm() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();

  const [step, setStep] = useState<SignUpStep>('form');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailCode, setEmailCode] = useState('');
  const [phoneCode, setPhoneCode] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [legalAccepted, setLegalAccepted] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);

  const isSubmitting = fetchStatus === 'fetching';
  const missingFields = signUp.missingFields ?? [];

  const finalizeSignUp = async () => {
    const { error } = await signUp.finalize({
      navigate: ({ session, decorateUrl }) => {
        if (session?.currentTask) return;
        router.replace(decorateUrl('/') as Href);
      },
    });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
    }
  };

  const advanceSignUpStep = async (sendVerificationIfNeeded: boolean) => {
    if (signUp.status === 'complete' && signUp.createdSessionId) {
      await finalizeSignUp();
      return;
    }

    if (signUp.existingSession) {
      setSubmitError('An account with this email already has an active session. Please sign in.');
      return;
    }

    if (signUp.unverifiedFields.includes('email_address')) {
      if (sendVerificationIfNeeded) {
        const { error: sendError } = await signUp.verifications.sendEmailCode();
        if (sendError) {
          setSubmitError(getClerkErrorMessage(sendError));
          return;
        }
      }
      setStep('verify_email');
      return;
    }

    if (signUp.missingFields.length > 0) {
      const unsupported = signUp.missingFields.filter((field) => !SUPPORTED_MISSING_FIELDS.has(field));
      if (unsupported.length > 0) {
        setSubmitError(`Additional Clerk requirements must be completed: ${unsupported.join(', ')}`);
        return;
      }
      setStep('missing_fields');
      return;
    }

    if (signUp.unverifiedFields.includes('phone_number')) {
      if (sendVerificationIfNeeded) {
        const { error: sendError } = await signUp.verifications.sendPhoneCode();
        if (sendError) {
          setSubmitError(getClerkErrorMessage(sendError));
          return;
        }
      }
      setStep('verify_phone');
      return;
    }

    setSubmitError(
      `Sign-up could not create a session yet (status: ${signUp.status}). Check your Clerk sign-up settings.`,
    );
  };

  const handleSignUp = async () => {
    setSubmitError(null);
    const { error } = await signUp.password({
      emailAddress: emailAddress.trim(),
      password,
    });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
      return;
    }

    await advanceSignUpStep(true);
  };

  const handleVerifyEmail = async () => {
    if (emailCode.length < OTP_LENGTH) {
      setSubmitError(`Enter the ${OTP_LENGTH}-digit verification code.`);
      return;
    }

    setSubmitError(null);
    const { error } = await signUp.verifications.verifyEmailCode({ code: emailCode });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
      return;
    }

    await advanceSignUpStep(true);
  };

  const handleVerifyPhone = async () => {
    if (phoneCode.length < OTP_LENGTH) {
      setSubmitError(`Enter the ${OTP_LENGTH}-digit SMS verification code.`);
      return;
    }

    setSubmitError(null);
    const { error } = await signUp.verifications.verifyPhoneCode({ code: phoneCode });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
      return;
    }

    await advanceSignUpStep(false);
  };

  const handleSubmitMissingFields = async () => {
    setSubmitError(null);
    const { error } = await signUp.update({
      ...(missingFields.includes('first_name') ? { firstName: firstName.trim() } : {}),
      ...(missingFields.includes('last_name') ? { lastName: lastName.trim() } : {}),
      ...(missingFields.includes('username') ? { username: username.trim() } : {}),
      ...(missingFields.includes('phone_number') ? { phoneNumber: phoneNumber.trim() } : {}),
      ...(missingFields.includes('legal_accepted') ? { legalAccepted } : {}),
    });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
      return;
    }

    await advanceSignUpStep(true);
  };

  const handleResendEmailCode = async () => {
    setSubmitError(null);
    const { error } = await signUp.verifications.sendEmailCode();
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
    }
  };

  const handleResetToForm = async () => {
    setSubmitError(null);
    setEmailCode('');
    setPhoneCode('');
    await signUp.reset();
    setStep('form');
  };

  const displayError =
    submitError ??
    getClerkErrorMessage(errors.fields.emailAddress) ??
    getClerkErrorMessage(errors.fields.password) ??
    getClerkErrorMessage(errors.fields.username) ??
    getClerkErrorMessage(errors.fields.firstName) ??
    getClerkErrorMessage(errors.fields.lastName) ??
    getClerkErrorMessage(errors.fields.phoneNumber) ??
    getClerkErrorMessage(errors.fields.code) ??
    getClerkErrorMessage(errors.global?.[0]);

  if (step === 'verify_email') {
    return (
      <AuthScreenShell>
        <View style={authStyles.container}>
        <Text style={authStyles.title}>Verify your email</Text>
        <Text style={authStyles.subtitle}>
          Enter the 6-digit verification code sent to {emailAddress.trim()}.
        </Text>

        <OtpCodeInput
          value={emailCode}
          onChangeText={setEmailCode}
          length={OTP_LENGTH}
          hasError={Boolean(displayError)}
          editable={!isSubmitting}
        />

        {displayError ? <KnotFeedbackBanner tone="error" message={displayError} /> : null}

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            authStyles.primaryButton,
            (isSubmitting || emailCode.length < OTP_LENGTH) && authStyles.primaryButtonDisabled,
            pressed && !(isSubmitting || emailCode.length < OTP_LENGTH) && authStyles.primaryButtonPressed,
          ]}
          disabled={isSubmitting || emailCode.length < OTP_LENGTH}
          onPress={handleVerifyEmail}>
          <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Verifying...' : 'Verify'}</Text>
        </Pressable>

        <View style={authStyles.actionRow}>
          <Pressable hitSlop={knotHitSlop} disabled={isSubmitting} onPress={handleResendEmailCode}>
            <Text style={authStyles.linkText}>Resend code</Text>
          </Pressable>
          <Pressable hitSlop={knotHitSlop} disabled={isSubmitting} onPress={handleResetToForm}>
            <Text style={authStyles.footerText}>Change email</Text>
          </Pressable>
        </View>
        </View>
      </AuthScreenShell>
    );
  }

  if (step === 'verify_phone') {
    return (
      <AuthScreenShell>
        <View style={authStyles.container}>
        <Text style={authStyles.title}>Verify your phone</Text>
        <Text style={authStyles.subtitle}>Enter the 6-digit SMS code sent to {phoneNumber.trim()}.</Text>

        <OtpCodeInput
          value={phoneCode}
          onChangeText={setPhoneCode}
          length={OTP_LENGTH}
          hasError={Boolean(displayError)}
          editable={!isSubmitting}
        />

        {displayError ? <KnotFeedbackBanner tone="error" message={displayError} /> : null}

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            authStyles.primaryButton,
            (isSubmitting || phoneCode.length < OTP_LENGTH) && authStyles.primaryButtonDisabled,
            pressed && !(isSubmitting || phoneCode.length < OTP_LENGTH) && authStyles.primaryButtonPressed,
          ]}
          disabled={isSubmitting || phoneCode.length < OTP_LENGTH}
          onPress={handleVerifyPhone}>
          <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Verifying...' : 'Verify phone'}</Text>
        </Pressable>
        </View>
      </AuthScreenShell>
    );
  }

  if (step === 'missing_fields') {
    return (
      <AuthScreenShell>
        <View style={authStyles.container}>
        <Text style={authStyles.title}>Finish setting up</Text>
        <Text style={authStyles.subtitle}>Complete the remaining required details for your account.</Text>

        {missingFields.includes('first_name') ? (
          <View style={authStyles.fieldGroup}>
            <Text style={authStyles.fieldLabel}>First name</Text>
            <TextInput
              style={authStyles.input}
              autoComplete="given-name"
              accessibilityLabel="First name"
              placeholder="First name"
              placeholderTextColor={knotTheme.textMuted}
              value={firstName}
              onChangeText={setFirstName}
            />
          </View>
        ) : null}

        {missingFields.includes('last_name') ? (
          <View style={authStyles.fieldGroup}>
            <Text style={authStyles.fieldLabel}>Last name</Text>
            <TextInput
              style={authStyles.input}
              autoComplete="family-name"
              accessibilityLabel="Last name"
              placeholder="Last name"
              placeholderTextColor={knotTheme.textMuted}
              value={lastName}
              onChangeText={setLastName}
            />
          </View>
        ) : null}

        {missingFields.includes('username') ? (
          <View style={authStyles.fieldGroup}>
            <Text style={authStyles.fieldLabel}>Username</Text>
            <TextInput
              style={authStyles.input}
              autoCapitalize="none"
              autoComplete="username"
              accessibilityLabel="Username"
              placeholder="Username"
              placeholderTextColor={knotTheme.textMuted}
              value={username}
              onChangeText={setUsername}
            />
          </View>
        ) : null}

        {missingFields.includes('phone_number') ? (
          <View style={authStyles.fieldGroup}>
            <Text style={authStyles.fieldLabel}>Phone number</Text>
            <TextInput
              style={authStyles.input}
              keyboardType="phone-pad"
              autoComplete="tel"
              accessibilityLabel="Phone number"
              placeholder="Phone number (e.g. +15551234567)"
              placeholderTextColor={knotTheme.textMuted}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
            />
          </View>
        ) : null}

        {missingFields.includes('legal_accepted') ? (
          <Pressable style={authStyles.checkboxRow} onPress={() => setLegalAccepted((prev) => !prev)}>
            <View style={[authStyles.checkbox, legalAccepted && authStyles.checkboxChecked]}>
              {legalAccepted ? <KnotIcon name="check" size={14} color="#FFFFFF" /> : null}
            </View>
            <Text style={authStyles.footerText}>I accept the Terms of Service and Privacy Policy</Text>
          </Pressable>
        ) : null}

        {displayError ? <KnotFeedbackBanner tone="error" message={displayError} /> : null}

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            authStyles.primaryButton,
            isSubmitting && authStyles.primaryButtonDisabled,
            pressed && !isSubmitting && authStyles.primaryButtonPressed,
          ]}
          disabled={isSubmitting}
          onPress={handleSubmitMissingFields}>
          <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Saving...' : 'Continue'}</Text>
        </Pressable>
        </View>
      </AuthScreenShell>
    );
  }

  return (
    <AuthScreenShell>
      <View style={authStyles.container}>
      <Text style={authStyles.title}>Create account</Text>
      <Text style={authStyles.subtitle}>Sign up with your email and password.</Text>

      <View style={authStyles.fieldGroup}>
        <Text style={authStyles.fieldLabel}>Email address</Text>
        <TextInput
          style={authStyles.input}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          accessibilityLabel="Email address"
          placeholder="you@example.com"
          placeholderTextColor={knotTheme.textMuted}
          value={emailAddress}
          onChangeText={setEmailAddress}
        />
      </View>

      <View style={authStyles.fieldGroup}>
        <Text style={authStyles.fieldLabel}>Password</Text>
        <View style={authStyles.passwordRow}>
          <TextInput
            style={authStyles.passwordInput}
            autoComplete="new-password"
            accessibilityLabel="Password"
            placeholder="Create a password"
            placeholderTextColor={knotTheme.textMuted}
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
          />
          <Pressable
            hitSlop={knotHitSlop}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            style={authStyles.eyeButton}
            onPress={() => setShowPassword((prev) => !prev)}>
            <KnotIcon
              name={showPassword ? 'eye-off' : 'eye'}
              size={18}
              color={knotTheme.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {displayError ? <KnotFeedbackBanner tone="error" message={displayError} /> : null}

      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [
          authStyles.primaryButton,
          isSubmitting && authStyles.primaryButtonDisabled,
          pressed && !isSubmitting && authStyles.primaryButtonPressed,
        ]}
        disabled={isSubmitting}
        onPress={handleSignUp}>
        <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Creating account...' : 'Sign up'}</Text>
      </Pressable>

      {/* Required for sign-up flows on Expo web; Clerk skips browser CAPTCHA on Android and iOS */}
      <View nativeID="clerk-captcha" />

      <View style={authStyles.footerRow}>
        <Text style={authStyles.footerText}>Already have an account?</Text>
        <Link href="/(auth)/sign-in" asChild>
          <Pressable hitSlop={knotHitSlop}>
            <Text style={authStyles.linkText}>Sign in</Text>
          </Pressable>
        </Link>
      </View>
      </View>
    </AuthScreenShell>
  );
}
