import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { KnotButton, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { syncAndroidWidget } from '@/lib/knotWidget';
import { useSupabaseClient } from '@/lib/supabase';
import { knotHitSlop, knotTabularNumbers, knotTheme } from '@/lib/theme';

function formatZoneClock(timezone: string, date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return 'Invalid timezone';
  }
}

function getZoneHour(timezone: string, date: Date): number | null {
  try {
    const str = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
    }).format(date);
    return Number(str);
  } catch {
    return null;
  }
}

/**
 * Long-Distance Toolkit: prefilled LDR config, distance, meetup countdown, and custom time slot converter (KNOT-038..040).
 */
export function LdrScreen() {
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;

  const [now, setNow] = useState(() => new Date());
  const [hourOffset, setHourOffset] = useState(0);
  const [meetupDate, setMeetupDate] = useState<string | null>(null);
  const [zoneA, setZoneA] = useState<string | null>(null);
  const [zoneB, setZoneB] = useState<string | null>(null);
  const [distanceKm, setDistanceKm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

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

  const meetupInputValue = meetupDate ?? (ldrQuery.data?.next_meetup_at ? ldrQuery.data.next_meetup_at.slice(0, 10) : '');
  const zoneAInputValue = zoneA ?? ldrQuery.data?.partner_a_timezone ?? 'Asia/Kolkata';
  const zoneBInputValue = zoneB ?? ldrQuery.data?.partner_b_timezone ?? 'America/New_York';
  const distanceInputValue =
    distanceKm ??
    (ldrQuery.data?.distance_km !== null && ldrQuery.data?.distance_km !== undefined
      ? String(ldrQuery.data.distance_km)
      : '');

  const saveConfig = useMutation({
    mutationFn: async () => {
      if (!coupleId) throw new Error('Couple required');
      const isoMeetup = /^\d{4}-\d{2}-\d{2}$/.test(meetupInputValue.trim())
        ? `${meetupInputValue.trim()}T09:00:00Z`
        : ldrQuery.data?.next_meetup_at ?? null;
      const parsedDistance = distanceInputValue.trim() ? Number(distanceInputValue) : null;
      const { error: upErr } = await supabase.from('ldr_config').upsert({
        couple_id: coupleId,
        partner_a_timezone: zoneAInputValue.trim() || 'Asia/Kolkata',
        partner_b_timezone: zoneBInputValue.trim() || 'Asia/Kolkata',
        next_meetup_at: isoMeetup,
        distance_km: parsedDistance && Number.isFinite(parsedDistance) ? parsedDistance : null,
        updated_at: new Date().toISOString(),
      });
      if (upErr) throw upErr;
    },
    onSuccess: () => {
      setError(null);
      setSavedNotice('LDR schedule saved.');
      void queryClient.invalidateQueries({ queryKey: ['ldr', coupleId] });
    },
  });

  const activeZoneA = zoneAInputValue;
  const activeZoneB = zoneBInputValue;
  const previewTime = new Date(now.getTime() + hourOffset * 3_600_000);
  const hourA = getZoneHour(activeZoneA, previewTime);
  const hourB = getZoneHour(activeZoneB, previewTime);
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
      meetupHeadline: diffSec === 0 ? 'Reunion day' : `${days}d · ${hours}h until meetup`,
      meetupSubline: `${activeZoneA.split('/')[1] ?? activeZoneA} · ${activeZoneB.split('/')[1] ?? activeZoneB}`,
    });
  }, [activeZoneA, activeZoneB, coupleId, days, diffSec, hours, targetMs]);

  return (
    <ProfileShell title="LDR Toolkit">
      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Next meetup countdown</Text>
        {targetMs ? (
          diffSec === 0 ? (
            <Text style={styles.countdown}>Today is reunion day.</Text>
          ) : (
            <Text style={styles.countdown}>
              {days}d · {hours}h · {mins}m · {secs}s
            </Text>
          )
        ) : (
          <Text style={profileStyles.mutedText}>Set your next meetup date below (YYYY-MM-DD).</Text>
        )}
        {ldrQuery.data?.distance_km ? (
          <Text style={profileStyles.mutedText}>
            Distance bridged: {ldrQuery.data.distance_km.toLocaleString()} km apart
          </Text>
        ) : null}
      </View>

      <View style={profileStyles.card}>
        <View style={profileStyles.itemRow}>
          <Text style={profileStyles.sectionTitle}>
            Dual clocks {hourOffset === 0 ? '(Live)' : `(${hourOffset > 0 ? `+${hourOffset}h` : `${hourOffset}h`})`}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              hitSlop={knotHitSlop}
              style={profileStyles.chipButton}
              onPress={() => setHourOffset((h) => h - 1)}>
              <Text style={profileStyles.chipButtonText}>-1h</Text>
            </Pressable>
            <Pressable
              hitSlop={knotHitSlop}
              style={profileStyles.chipButton}
              onPress={() => setHourOffset(0)}>
              <Text style={profileStyles.chipButtonText}>Now</Text>
            </Pressable>
            <Pressable
              hitSlop={knotHitSlop}
              style={profileStyles.chipButton}
              onPress={() => setHourOffset((h) => h + 1)}>
              <Text style={profileStyles.chipButtonText}>+1h</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.clockRow}>
          <View style={styles.clockBox}>
            <Text style={profileStyles.mutedText}>{activeZoneA}</Text>
            <Text style={styles.clockTime}>{formatZoneClock(activeZoneA, previewTime)}</Text>
          </View>
          <View style={styles.clockBox}>
            <Text style={profileStyles.mutedText}>{activeZoneB}</Text>
            <Text style={styles.clockTime}>{formatZoneClock(activeZoneB, previewTime)}</Text>
          </View>
        </View>
        <KnotFeedbackBanner
          tone={isGoodCallWindow ? 'success' : 'info'}
          message={
            isGoodCallWindow
              ? 'Best Call Window right now (both within 07:00–23:00)'
              : 'Quiet hours in one timezone — send a voice note or scheduled love note.'
          }
        />
      </View>

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Update LDR config</Text>
        <Text style={profileStyles.sectionLabel}>Next meetup date (YYYY-MM-DD)</Text>
        <TextInput
          style={profileStyles.input}
          accessibilityLabel="Next meetup date"
          placeholder="YYYY-MM-DD"
          placeholderTextColor={knotTheme.textMuted}
          value={meetupInputValue}
          onChangeText={setMeetupDate}
        />
        <Text style={profileStyles.sectionLabel}>Distance in km (optional)</Text>
        <TextInput
          style={profileStyles.input}
          keyboardType="numeric"
          accessibilityLabel="Distance in kilometers"
          placeholder="e.g., 12400"
          placeholderTextColor={knotTheme.textMuted}
          value={distanceInputValue}
          onChangeText={setDistanceKm}
        />
        <Text style={profileStyles.sectionLabel}>Your IANA timezone</Text>
        <TextInput
          style={profileStyles.input}
          accessibilityLabel="Your IANA timezone"
          placeholder="e.g., Asia/Kolkata"
          placeholderTextColor={knotTheme.textMuted}
          value={zoneAInputValue}
          onChangeText={setZoneA}
        />
        <Text style={profileStyles.sectionLabel}>Partner timezone</Text>
        <TextInput
          style={profileStyles.input}
          accessibilityLabel="Partner IANA timezone"
          placeholder="e.g., America/New_York"
          placeholderTextColor={knotTheme.textMuted}
          value={zoneBInputValue}
          onChangeText={setZoneB}
        />
        {error ? <KnotFeedbackBanner tone="error" message={error} /> : null}
        {savedNotice ? <KnotFeedbackBanner tone="success" message={savedNotice} /> : null}
        <KnotButton
          label={saveConfig.isPending ? 'Saving...' : 'Save LDR settings'}
          icon="check"
          variant="primary"
          loading={saveConfig.isPending}
          onPress={() =>
            void saveConfig
              .mutateAsync()
              .catch((err) => setError(formatSupabaseError(err, 'Failed')))
          }
        />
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
    ...knotTabularNumbers,
    fontSize: 18,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
});
