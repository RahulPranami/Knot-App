import { useSignIn } from '@clerk/expo';
import { type Href, Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { knotHitSlop, knotTheme } from '@/lib/theme';
import { AuthScreenShell } from './AuthScreenShell';
import { OtpCodeInput } from './OtpCodeInput';
import { authStyles, getClerkErrorMessage } from './authShared';

type SignInStep = 'sign_in' | 'forgot_email' | 'reset_code' | 'new_password';

const OTP_LENGTH = 6;

/**
 * Custom email/password sign-in and forgot-password reset flow using Clerk Core 3 `useSignIn()`.
 */
export function SignInForm() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();

  const [step, setStep] = useState<SignInStep>('sign_in');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isSubmitting = fetchStatus === 'fetching';

  const finalizeSignIn = async () => {
    const { error: finalizeError } = await signIn.finalize({
      navigate: ({ session, decorateUrl }) => {
        if (session?.currentTask) return;
        router.replace(decorateUrl('/') as Href);
      },
    });
    if (finalizeError) {
      setSubmitError(getClerkErrorMessage(finalizeError));
    }
  };

  const handleSignIn = async () => {
    setSubmitError(null);
    const { error } = await signIn.password({
      emailAddress: emailAddress.trim(),
      password,
    });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
      return;
    }

    if (signIn.status === 'complete') {
      await finalizeSignIn();
      return;
    }

    setSubmitError('Additional verification is required to complete sign-in.');
  };

  const handleSendResetCode = async () => {
    const identifier = emailAddress.trim();
    if (!identifier) {
      setSubmitError('Enter your email address first.');
      return;
    }

    setSubmitError(null);
    const { error: createError } = await signIn.create({ identifier });
    if (createError) {
      setSubmitError(getClerkErrorMessage(createError));
      return;
    }

    const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
    if (sendError) {
      setSubmitError(getClerkErrorMessage(sendError));
      return;
    }

    setStep('reset_code');
  };

  const handleVerifyResetCode = async () => {
    if (resetCode.length < OTP_LENGTH) {
      setSubmitError(`Enter the ${OTP_LENGTH}-digit reset code.`);
      return;
    }

    setSubmitError(null);
    const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: resetCode });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
      return;
    }

    if (signIn.status === 'needs_new_password') {
      setStep('new_password');
      return;
    }

    if (signIn.status === 'complete') {
      await finalizeSignIn();
      return;
    }

    setSubmitError(`Unexpected sign-in status: ${signIn.status}`);
  };

  const handleSubmitNewPassword = async () => {
    setSubmitError(null);
    const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword });
    if (error) {
      setSubmitError(getClerkErrorMessage(error));
      return;
    }

    if (signIn.status === 'complete') {
      await finalizeSignIn();
      return;
    }

    setSubmitError(`Could not complete password reset (status: ${signIn.status}).`);
  };

  const handleBackToSignIn = async () => {
    setSubmitError(null);
    setResetCode('');
    setNewPassword('');
    await signIn.reset();
    setStep('sign_in');
  };

  const displayError =
    submitError ??
    getClerkErrorMessage(errors.fields.identifier) ??
    getClerkErrorMessage(errors.fields.password) ??
    getClerkErrorMessage(errors.fields.code) ??
    getClerkErrorMessage(errors.global?.[0]);

  if (step === 'forgot_email') {
    return (
      <AuthScreenShell>
        <View style={authStyles.container}>
          <Text style={authStyles.title}>Reset password</Text>
          <Text style={authStyles.subtitle}>Enter your account email to receive a 6-digit reset code.</Text>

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

          {displayError ? <KnotFeedbackBanner tone="error" message={displayError} /> : null}

          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              authStyles.primaryButton,
              isSubmitting && authStyles.primaryButtonDisabled,
              pressed && !isSubmitting && authStyles.primaryButtonPressed,
            ]}
            disabled={isSubmitting}
            onPress={handleSendResetCode}>
            <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Sending...' : 'Send reset code'}</Text>
          </Pressable>

          <View style={authStyles.footerRow}>
            <Pressable hitSlop={knotHitSlop} onPress={handleBackToSignIn}>
              <Text style={authStyles.linkText}>Back to sign in</Text>
            </Pressable>
          </View>
        </View>
      </AuthScreenShell>
    );
  }

  if (step === 'reset_code') {
    return (
      <AuthScreenShell>
        <View style={authStyles.container}>
          <Text style={authStyles.title}>Enter reset code</Text>
          <Text style={authStyles.subtitle}>Enter the 6-digit code sent to {emailAddress.trim()}.</Text>

          <OtpCodeInput
            value={resetCode}
            onChangeText={setResetCode}
            length={OTP_LENGTH}
            hasError={Boolean(displayError)}
            editable={!isSubmitting}
          />

          {displayError ? <KnotFeedbackBanner tone="error" message={displayError} /> : null}

          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              authStyles.primaryButton,
              (isSubmitting || resetCode.length < OTP_LENGTH) && authStyles.primaryButtonDisabled,
              pressed && !(isSubmitting || resetCode.length < OTP_LENGTH) && authStyles.primaryButtonPressed,
            ]}
            disabled={isSubmitting || resetCode.length < OTP_LENGTH}
            onPress={handleVerifyResetCode}>
            <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Verifying...' : 'Verify code'}</Text>
          </Pressable>

          <View style={authStyles.actionRow}>
            <Pressable hitSlop={knotHitSlop} disabled={isSubmitting} onPress={handleSendResetCode}>
              <Text style={authStyles.linkText}>Resend code</Text>
            </Pressable>
            <Pressable hitSlop={knotHitSlop} disabled={isSubmitting} onPress={handleBackToSignIn}>
              <Text style={authStyles.footerText}>Back to sign in</Text>
            </Pressable>
          </View>
        </View>
      </AuthScreenShell>
    );
  }

  if (step === 'new_password') {
    return (
      <AuthScreenShell>
        <View style={authStyles.container}>
          <Text style={authStyles.title}>Choose a new password</Text>
          <Text style={authStyles.subtitle}>Set a new password for {emailAddress.trim()}.</Text>

          <View style={authStyles.fieldGroup}>
            <Text style={authStyles.fieldLabel}>New password</Text>
            <View style={authStyles.passwordRow}>
              <TextInput
                style={authStyles.passwordInput}
                autoComplete="new-password"
                accessibilityLabel="New password"
                placeholder="Enter new password"
                placeholderTextColor={knotTheme.textMuted}
                secureTextEntry={!showNewPassword}
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <Pressable
                hitSlop={knotHitSlop}
                accessibilityRole="button"
                accessibilityLabel={showNewPassword ? 'Hide password' : 'Show password'}
                style={authStyles.eyeButton}
                onPress={() => setShowNewPassword((prev) => !prev)}>
                <KnotIcon
                  name={showNewPassword ? 'eye-off' : 'eye'}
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
            onPress={handleSubmitNewPassword}>
            <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Updating...' : 'Update password'}</Text>
          </Pressable>
        </View>
      </AuthScreenShell>
    );
  }

  return (
    <AuthScreenShell>
      <View style={authStyles.container}>
        <Text style={authStyles.title}>Welcome back</Text>
        <Text style={authStyles.subtitle}>Sign in with your email and password.</Text>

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
              autoComplete="password"
              accessibilityLabel="Password"
              placeholder="Enter password"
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

        <View style={authStyles.actionRow}>
          <Pressable
            hitSlop={knotHitSlop}
            onPress={() => {
              setSubmitError(null);
              setStep('forgot_email');
            }}>
            <Text style={authStyles.linkText}>Forgot password?</Text>
          </Pressable>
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
          onPress={handleSignIn}>
          <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Signing in...' : 'Sign in'}</Text>
        </Pressable>

        <View style={authStyles.footerRow}>
          <Text style={authStyles.footerText}>Don&apos;t have an account?</Text>
          <Link href="/(auth)/sign-up" asChild>
            <Pressable hitSlop={knotHitSlop}>
              <Text style={authStyles.linkText}>Sign up</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </AuthScreenShell>
  );
}
