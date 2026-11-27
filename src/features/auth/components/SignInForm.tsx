import { useSignIn } from '@clerk/expo';
import { type Href, Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { knotTheme } from '@/lib/theme';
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
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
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

          <TextInput
            style={authStyles.input}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="Enter email"
            placeholderTextColor={knotTheme.textMuted}
            value={emailAddress}
            onChangeText={setEmailAddress}
          />

          {displayError ? <Text style={authStyles.errorText}>{displayError}</Text> : null}

          <Pressable
            style={[authStyles.primaryButton, isSubmitting && authStyles.primaryButtonDisabled]}
            disabled={isSubmitting}
            onPress={handleSendResetCode}>
            <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Sending...' : 'Send reset code'}</Text>
          </Pressable>

          <View style={authStyles.footerRow}>
            <Pressable onPress={handleBackToSignIn}>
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

          {displayError ? <Text style={authStyles.errorText}>{displayError}</Text> : null}

          <Pressable
            style={[
              authStyles.primaryButton,
              (isSubmitting || resetCode.length < OTP_LENGTH) && authStyles.primaryButtonDisabled,
            ]}
            disabled={isSubmitting || resetCode.length < OTP_LENGTH}
            onPress={handleVerifyResetCode}>
            <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Verifying...' : 'Verify code'}</Text>
          </Pressable>

          <View style={authStyles.actionRow}>
            <Pressable disabled={isSubmitting} onPress={handleSendResetCode}>
              <Text style={authStyles.linkText}>Resend code</Text>
            </Pressable>
            <Pressable disabled={isSubmitting} onPress={handleBackToSignIn}>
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

          <TextInput
            style={authStyles.input}
            autoComplete="new-password"
            placeholder="New password"
            placeholderTextColor={knotTheme.textMuted}
            secureTextEntry
            value={newPassword}
            onChangeText={setNewPassword}
          />

          {displayError ? <Text style={authStyles.errorText}>{displayError}</Text> : null}

          <Pressable
            style={[authStyles.primaryButton, isSubmitting && authStyles.primaryButtonDisabled]}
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
        <Text style={authStyles.title}>Sign in</Text>
        <Text style={authStyles.subtitle}>Sign in with your email and password.</Text>

        <TextInput
          style={authStyles.input}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="Enter email"
          placeholderTextColor={knotTheme.textMuted}
          value={emailAddress}
          onChangeText={setEmailAddress}
        />

        <TextInput
          style={authStyles.input}
          autoComplete="password"
          placeholder="Enter password"
          placeholderTextColor={knotTheme.textMuted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <View style={authStyles.actionRow}>
          <Pressable
            onPress={() => {
              setSubmitError(null);
              setStep('forgot_email');
            }}>
            <Text style={authStyles.linkText}>Forgot password?</Text>
          </Pressable>
        </View>

        {displayError ? <Text style={authStyles.errorText}>{displayError}</Text> : null}

        <Pressable
          style={[authStyles.primaryButton, isSubmitting && authStyles.primaryButtonDisabled]}
          disabled={isSubmitting}
          onPress={handleSignIn}>
          <Text style={authStyles.primaryButtonText}>{isSubmitting ? 'Signing in...' : 'Sign in'}</Text>
        </Pressable>

        <View style={authStyles.footerRow}>
          <Text style={authStyles.footerText}>Don&apos;t have an account?</Text>
          <Link href="/(auth)/sign-up" asChild>
            <Pressable>
              <Text style={authStyles.linkText}>Sign up</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </AuthScreenShell>
  );
}
