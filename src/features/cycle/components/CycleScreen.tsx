import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import { evaluateCycleState } from '@/lib/cycleEngine';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';

const FLOWS = ['none', 'spotting', 'light', 'medium', 'heavy'] as const;

/**
 * Cycle Tracker with deterministic phase predictions, symptom logging, and opt-in partner sharing (KNOT-052..056).
 */
export function CycleScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerId = coupleState?.partner?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const [isPeriodToday, setIsPeriodToday] = useState(true);
  const [flow, setFlow] = useState<(typeof FLOWS)[number]>('medium');
  const [energy, setEnergy] = useState(3);
  const [mood, setMood] = useState('');
  const [error, setError] = useState<string | null>(null);

  const cycleQuery = useQuery({
    queryKey: ['cycle', userId, partnerId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return { ownSettings: null, ownLogs: [], partnerSettings: null, partnerLogs: [] };

      const [
        { data: ownSettings, error: osErr },
        { data: ownLogs, error: olErr },
        partnerSettingsRes,
        partnerLogsRes,
      ] = await Promise.all([
        supabase.from('cycle_settings').select('*').eq('user_id', userId).maybeSingle(),
        supabase
          .from('cycle_logs')
          .select('*')
          .eq('user_id', userId)
          .order('log_date', { ascending: false })
          .limit(30),
        partnerId
          ? supabase.from('cycle_settings').select('*').eq('user_id', partnerId).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        partnerId
          ? supabase
              .from('cycle_logs')
              .select('*')
              .eq('user_id', partnerId)
              .order('log_date', { ascending: false })
              .limit(10)
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (osErr) throw osErr;
      if (olErr) throw olErr;
      return {
        ownSettings,
        ownLogs: ownLogs ?? [],
        partnerSettings: partnerSettingsRes.data ?? null,
        partnerLogs: partnerLogsRes.data ?? [],
      };
    },
  });

  const saveLog = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('Not signed in');
      const today = new Date().toISOString().slice(0, 10);

      await supabase.from('cycle_settings').upsert({
        user_id: userId,
        couple_id: coupleId,
        updated_at: new Date().toISOString(),
      });

      const { error: logErr } = await supabase.from('cycle_logs').upsert(
        {
          user_id: userId,
          couple_id: coupleId,
          log_date: today,
          is_period: isPeriodToday,
          flow: isPeriodToday ? flow : 'none',
          energy,
          mood: mood.trim() || null,
        },
        { onConflict: 'user_id,log_date' },
      );
      if (logErr) throw logErr;
    },
    onSuccess: () => {
      setMood('');
      void queryClient.invalidateQueries({ queryKey: ['cycle', userId, partnerId] });
    },
  });

  const toggleSetting = useMutation({
    mutationFn: async (patch: {
      share_phase?: boolean;
      share_fertility?: boolean;
      share_symptoms?: boolean;
    }) => {
      if (!userId) throw new Error('Not signed in');
      const { error: upErr } = await supabase.from('cycle_settings').upsert({
        user_id: userId,
        couple_id: coupleId,
        ...patch,
        updated_at: new Date().toISOString(),
      });
      if (upErr) throw upErr;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['cycle', userId, partnerId] }),
  });

  const ownLogs = cycleQuery.data?.ownLogs ?? [];
  const periodStarts = ownLogs.filter((item) => item.is_period).map((item) => item.log_date);
  const prediction = evaluateCycleState({
    lastPeriodStart: periodStarts[0] ?? null,
    avgCycleLength: cycleQuery.data?.ownSettings?.avg_cycle_length ?? 28,
    avgPeriodLength: cycleQuery.data?.ownSettings?.avg_period_length ?? 5,
    loggedCyclesCount: periodStarts.length,
  });

  const partnerSettings = cycleQuery.data?.partnerSettings ?? null;
  const partnerLogs = cycleQuery.data?.partnerLogs ?? [];
  const partnerStarts = partnerLogs.filter((item) => item.is_period).map((item) => item.log_date);
  const partnerPrediction = partnerSettings?.share_phase
    ? evaluateCycleState({
        lastPeriodStart: partnerStarts[0] ?? null,
        avgCycleLength: partnerSettings.avg_cycle_length,
        avgPeriodLength: partnerSettings.avg_period_length,
        loggedCyclesCount: partnerStarts.length,
      })
    : null;

  return (
    <ProfileShell title="Cycle Tracker">
      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>{prediction.phaseLabel}</Text>
        <Text style={profileStyles.mutedText}>
          {prediction.selfCareTip} (Confidence: {prediction.confidence})
        </Text>
        {prediction.nextPeriodDate ? (
          <Text style={profileStyles.mutedText}>
            Next predicted period: {prediction.nextPeriodDate} · Est. ovulation:{' '}
            {prediction.ovulationDate}
          </Text>
        ) : null}
      </View>

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Today&apos;s quick check-in</Text>
        <View style={styles.switchRow}>
          <Text style={styles.label}>Period active today</Text>
          <Switch
            value={isPeriodToday}
            onValueChange={setIsPeriodToday}
            trackColor={{ true: knotTheme.coral, false: knotTheme.borderStrong }}
          />
        </View>

        {isPeriodToday ? (
          <View style={profileStyles.inlineActions}>
            {FLOWS.map((f) => (
              <Pressable
                key={f}
                style={[profileStyles.chipButton, flow === f && styles.activeChip]}
                onPress={() => setFlow(f)}>
                <Text style={[profileStyles.chipButtonText, flow === f && styles.activeChipText]}>
                  {f}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text style={styles.label}>Energy ({energy}/5)</Text>
        <View style={profileStyles.inlineActions}>
          {[1, 2, 3, 4, 5].map((level) => (
            <Pressable
              key={level}
              style={[profileStyles.chipButton, energy === level && styles.activeChip]}
              onPress={() => setEnergy(level)}>
              <Text style={[profileStyles.chipButtonText, energy === level && styles.activeChipText]}>
                {level}
              </Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          style={profileStyles.input}
          placeholder="Mood or symptoms (optional)"
          placeholderTextColor={knotTheme.textMuted}
          value={mood}
          onChangeText={setMood}
        />

        {error ? <Text style={profileStyles.errorText}>{error}</Text> : null}

        <Pressable
          style={profileStyles.primaryButton}
          onPress={() =>
            void saveLog
              .mutateAsync()
              .catch((err) => setError(formatSupabaseError(err, 'Failed to save log')))
          }>
          <Text style={profileStyles.primaryButtonText}>
            {saveLog.isPending ? 'Saving...' : 'Save today’s cycle log'}
          </Text>
        </Pressable>
      </View>

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Partner sharing consent (default OFF)</Text>
        <View style={styles.switchRow}>
          <Text style={styles.label}>Share current phase &amp; tips</Text>
          <Switch
            value={Boolean(cycleQuery.data?.ownSettings?.share_phase)}
            onValueChange={(value) => void toggleSetting.mutateAsync({ share_phase: value })}
            trackColor={{ true: knotTheme.plum, false: knotTheme.borderStrong }}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.label}>Share fertility window</Text>
          <Switch
            value={Boolean(cycleQuery.data?.ownSettings?.share_fertility)}
            onValueChange={(value) => void toggleSetting.mutateAsync({ share_fertility: value })}
            trackColor={{ true: knotTheme.plum, false: knotTheme.borderStrong }}
          />
        </View>
      </View>

      {partnerPrediction ? (
        <View style={[profileStyles.card, { backgroundColor: knotTheme.coralTint }]}>
          <Text style={profileStyles.sectionTitle}>
            {partnerName}&apos;s awareness card: {partnerPrediction.phaseLabel}
          </Text>
          <Text style={profileStyles.mutedText}>{partnerPrediction.partnerSupportTip}</Text>
        </View>
      ) : null}
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: knotTheme.textPrimary,
  },
  activeChip: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  activeChipText: {
    color: knotTheme.surface,
  },
});
