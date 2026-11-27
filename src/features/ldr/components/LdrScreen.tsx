import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import { syncAndroidWidget } from '@/lib/knotWidget';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTabularNumbers, knotTheme } from '@/lib/theme';

function formatZoneClock(timezone: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    return 'Invalid timezone';
  }
}

function getZoneHour(timezone: string, now: Date): number | null {
  try {
    const str = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
    }).format(now);
    return Number(str);
  } catch {
    return null;
  }
}

/**
 * Long-Distance Toolkit: live meetup countdown + dual timezone clocks + 07:00-23:00 call overlap (KNOT-038..040).
 */
export function LdrScreen() {
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;

  const [now, setNow] = useState(() => new Date());
  const [meetupDate, setMeetupDate] = useState('');
  const [zoneA, setZoneA] = useState('Asia/Kolkata');
  const [zoneB, setZoneB] = useState('America/New_York');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const ldrQuery = useQuery({
    queryKey: ['ldr', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      if (!coupleId) return null;
      const { data, error: qErr } = await supabase
        .from('ldr_config')
        .select('*')
        .eq('couple_id', coupleId)
        .maybeSingle();
      if (qErr) throw qErr;
      return data;
    },
  });

  const saveConfig = useMutation({
    mutationFn: async () => {
      if (!coupleId) throw new Error('Couple required');
      const isoMeetup = /^\d{4}-\d{2}-\d{2}$/.test(meetupDate.trim())
        ? `${meetupDate.trim()}T09:00:00Z`
        : ldrQuery.data?.next_meetup_at ?? null;
      const { error: upErr } = await supabase.from('ldr_config').upsert({
        couple_id: coupleId,
        partner_a_timezone: zoneA.trim() || 'Asia/Kolkata',
        partner_b_timezone: zoneB.trim() || 'Asia/Kolkata',
        next_meetup_at: isoMeetup,
        updated_at: new Date().toISOString(),
      });
      if (upErr) throw upErr;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['ldr', coupleId] }),
  });

  const activeZoneA = ldrQuery.data?.partner_a_timezone ?? zoneA;
  const activeZoneB = ldrQuery.data?.partner_b_timezone ?? zoneB;
  const hourA = getZoneHour(activeZoneA, now);
  const hourB = getZoneHour(activeZoneB, now);
  const isGoodCallWindow =
    hourA !== null && hourB !== null && hourA >= 7 && hourA <= 23 && hourB >= 7 && hourB <= 23;

  const targetMs = ldrQuery.data?.next_meetup_at
    ? new Date(ldrQuery.data.next_meetup_at).getTime()
    : null;
  const diffSec = targetMs ? Math.max(0, Math.floor((targetMs - now.getTime()) / 1000)) : 0;
  const days = Math.floor(diffSec / 86_400);
  const hours = Math.floor((diffSec % 86_400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  useEffect(() => {
    if (!coupleId || !targetMs) return;
    syncAndroidWidget({
      meetupHeadline: `${days}d · ${hours}h until meetup`,
      meetupSubline: `${activeZoneA.split('/')[1] ?? activeZoneA} · ${activeZoneB.split('/')[1] ?? activeZoneB}`,
    });
  }, [activeZoneA, activeZoneB, coupleId, days, hours, targetMs]);

  return (
    <ProfileShell title="LDR Toolkit">
      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Next meetup countdown</Text>
        {targetMs ? (
          <Text style={styles.countdown}>
            {days}d · {hours}h · {mins}m · {secs}s
          </Text>
        ) : (
          <Text style={profileStyles.mutedText}>Set your next meetup date below (YYYY-MM-DD).</Text>
        )}
      </View>

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Dual timezone clocks</Text>
        <View style={styles.clockRow}>
          <View style={styles.clockBox}>
            <Text style={profileStyles.mutedText}>{activeZoneA}</Text>
            <Text style={styles.clockTime}>{formatZoneClock(activeZoneA, now)}</Text>
          </View>
          <View style={styles.clockBox}>
            <Text style={profileStyles.mutedText}>{activeZoneB}</Text>
            <Text style={styles.clockTime}>{formatZoneClock(activeZoneB, now)}</Text>
          </View>
        </View>
        <Text style={isGoodCallWindow ? profileStyles.statusText : profileStyles.mutedText}>
          {isGoodCallWindow
            ? 'Best Call Window right now (both within 07:00–23:00)'
            : 'Quiet hours in one timezone — send a voice note or scheduled love note.'}
        </Text>
      </View>

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Update LDR config</Text>
        <TextInput
          style={profileStyles.input}
          placeholder="Next meetup date (YYYY-MM-DD)"
          placeholderTextColor={knotTheme.textMuted}
          value={meetupDate}
          onChangeText={setMeetupDate}
        />
        <TextInput
          style={profileStyles.input}
          placeholder="Your IANA timezone (e.g., Asia/Kolkata)"
          placeholderTextColor={knotTheme.textMuted}
          value={zoneA}
          onChangeText={setZoneA}
        />
        <TextInput
          style={profileStyles.input}
          placeholder="Partner timezone (e.g., America/New_York)"
          placeholderTextColor={knotTheme.textMuted}
          value={zoneB}
          onChangeText={setZoneB}
        />
        {error ? <Text style={profileStyles.errorText}>{error}</Text> : null}
        <Pressable
          style={profileStyles.primaryButton}
          onPress={() =>
            void saveConfig
              .mutateAsync()
              .catch((err) => setError(formatSupabaseError(err, 'Failed')))
          }>
          <Text style={profileStyles.primaryButtonText}>Save LDR settings</Text>
        </Pressable>
      </View>
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  countdown: {
    ...knotTabularNumbers,
    fontSize: 26,
    fontWeight: '800',
    color: knotTheme.coralInk,
  },
  clockRow: {
    flexDirection: 'row',
    gap: 10,
  },
  clockBox: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    backgroundColor: knotTheme.surfaceMuted,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 4,
  },
  clockTime: {
    fontSize: 18,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
});
