import { useAuth, useUser } from '@clerk/expo';
import type { SessionWithActivitiesResource } from '@clerk/shared/types';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';

import { extractThrownClerkError } from '../authShared';
import { knotTheme } from '@/lib/theme';
import { ProfileShell } from './ProfileShell';
import { profileStyles } from './profileStyles';

/**
 * Custom screen for active signed-in devices/sessions and connected external OAuth accounts.
 */
export function SessionsAndConnectionsScreen() {
  const { sessionId: currentSessionId } = useAuth();
  const { user } = useUser();

  const [sessions, setSessions] = useState<SessionWithActivitiesResource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const refreshSessions = useCallback(async () => {
    if (!user) return;
    setError(null);
    setIsLoading(true);
    try {
      const list = await user.getSessions();
      setSessions(list);
    } catch (err) {
      setError(extractThrownClerkError(err, 'Unable to load active sessions.'));
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    void user
      .getSessions()
      .then((list) => {
        if (!cancelled) {
          setSessions(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractThrownClerkError(err, 'Unable to load active sessions.'));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleRevokeSession = (session: SessionWithActivitiesResource) => {
    Alert.alert('Sign out device?', 'This will end the session on that device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out device',
        style: 'destructive',
        onPress: async () => {
          setError(null);
          setStatus(null);
          setIsBusy(true);
          try {
            await session.revoke();
            setSessions((prev) => prev.filter((item) => item.id !== session.id));
            setStatus('Device signed out.');
          } catch (err) {
            setError(extractThrownClerkError(err, 'Unable to revoke session.'));
          } finally {
            setIsBusy(false);
          }
        },
      },
    ]);
  };

  const handleDisconnectAccount = (accountId: string, label: string) => {
    Alert.alert('Disconnect account?', `Remove ${label} from your account?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect',
        style: 'destructive',
        onPress: async () => {
          const target = user?.externalAccounts.find((item) => item.id === accountId);
          if (!target) return;
          setError(null);
          setStatus(null);
          setIsBusy(true);
          try {
            await target.destroy();
            setStatus(`${label} disconnected.`);
          } catch (err) {
            setError(extractThrownClerkError(err, 'Unable to disconnect account.'));
          } finally {
            setIsBusy(false);
          }
        },
      },
    ]);
  };

  const externalAccounts = user?.externalAccounts ?? [];

  return (
    <ProfileShell title="Devices & connections">
      <View style={profileStyles.card}>
        <View style={profileStyles.itemRow}>
          <Text style={profileStyles.sectionTitle}>Active devices</Text>
          <Pressable disabled={isLoading || isBusy} onPress={refreshSessions}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: knotTheme.plumDeep }}>Refresh</Text>
          </Pressable>
        </View>

        {isLoading ? <ActivityIndicator /> : null}

        {!isLoading && sessions.length === 0 ? (
          <Text style={profileStyles.mutedText}>No active sessions found.</Text>
        ) : null}

        {sessions.map((session) => {
          const isCurrent = session.id === currentSessionId;
          const activity = session.latestActivity;
          const deviceLabel =
            [activity?.deviceType, activity?.browserName].filter(Boolean).join(' · ') || 'Device';
          const locationLabel = [activity?.city, activity?.country].filter(Boolean).join(', ');

          return (
            <View key={session.id} style={profileStyles.itemCard}>
              <View style={profileStyles.itemRow}>
                <Text style={profileStyles.sectionTitle}>{deviceLabel}</Text>
                {isCurrent ? (
                  <Text style={[profileStyles.badge, profileStyles.badgeSuccess]}>This device</Text>
                ) : null}
              </View>
              {locationLabel ? <Text style={profileStyles.mutedText}>{locationLabel}</Text> : null}
              {activity?.ipAddress ? (
                <Text style={profileStyles.mutedText}>IP: {activity.ipAddress}</Text>
              ) : null}
              <Text style={profileStyles.mutedText}>
                Last active: {new Date(session.lastActiveAt).toLocaleString()}
              </Text>
              {!isCurrent ? (
                <Pressable
                  style={[profileStyles.chipDangerButton, { alignSelf: 'flex-start' }]}
                  disabled={isBusy}
                  onPress={() => handleRevokeSession(session)}>
                  <Text style={profileStyles.chipDangerText}>Sign out device</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Connected accounts</Text>

        {externalAccounts.length === 0 ? (
          <Text style={profileStyles.mutedText}>No external social accounts connected.</Text>
        ) : null}

        {externalAccounts.map((account) => {
          const providerTitle = account.providerTitle();
          const identifier = account.accountIdentifier();
          return (
            <View key={account.id} style={profileStyles.itemCard}>
              <Text style={profileStyles.sectionTitle}>{providerTitle}</Text>
              <Text style={profileStyles.mutedText}>{identifier}</Text>
              <Pressable
                style={[profileStyles.chipDangerButton, { alignSelf: 'flex-start' }]}
                disabled={isBusy}
                onPress={() => handleDisconnectAccount(account.id, providerTitle)}>
                <Text style={profileStyles.chipDangerText}>Disconnect</Text>
              </Pressable>
            </View>
          );
        })}

        {error ? <Text style={profileStyles.errorText}>{error}</Text> : null}
        {status ? <Text style={profileStyles.statusText}>{status}</Text> : null}
      </View>
    </ProfileShell>
  );
}
