import { useAuth } from '@clerk/expo';
import { Redirect, useLocalSearchParams } from 'expo-router';

import { SignedInLanding } from '@/features/auth/components/SignedInLanding';

export default function InviteLinkRoute() {
  const { isLoaded, isSignedIn } = useAuth();
  const { code } = useLocalSearchParams<{ code?: string }>();

  if (!isLoaded) {
    return null;
  }

  if (!isSignedIn) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return <SignedInLanding initialInviteCode={code} />;
}
