import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { KnotButton, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { subscribeSharedPostgresChannel } from '@/lib/realtime';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTabularNumbers, knotTheme } from '@/lib/theme';

const FEEL_STARTERS = ['I felt hurt when...', 'I felt overwhelmed by...', 'I felt unheard when...'];
const NEED_STARTERS = ['What I need right now is...', 'It would help me if we...', 'I need reassurance that...'];
const PART_STARTERS = ['My part in this was...', 'I could have handled...', 'Next time I will try...'];

function formatDurationMinutes(startIso: string, endIso: string | null): string {
  if (!endIso) return 'Resolved';
  const mins = Math.max(1, Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60_000));
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return `${hrs}h ${rem}m to resolve`;
  }
  return `${mins}m to resolve`;
}

/**
 * Conflict resolution with cooldown timer, sentence starters, 3-step locked repair prompts, and time-to-resolve history (KNOT-031..034).
 */
export function ConflictScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const [topic, setTopic] = useState('');
  const [feelText, setFeelText] = useState('');
  const [needText, setNeedText] = useState('');
  const [myPartText, setMyPartText] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!coupleId) return;
    return subscribeSharedPostgresChannel(supabase, `knot-conflict-${coupleId}`, (channel) =>
      channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'conflict_sessions' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['conflict', coupleId] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'conflict_responses' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['conflict', coupleId] });
        }),
    );
  }, [coupleId, queryClient, supabase]);

  const conflictQuery = useQuery({
    queryKey: ['conflict', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      if (!coupleId) return { sessions: [], responses: [] };
      const { data: sessions, error: sessErr } = await supabase
        .from('conflict_sessions')
        .select('*')
        .eq('couple_id', coupleId)
        .order('created_at', { ascending: false })
        .limit(15);
      if (sessErr) throw sessErr;

      const active = (sessions ?? []).find((s) => s.status !== 'resolved');
      let responses: {
        id: string;
        user_id: string;
        feel_text: string;
        need_text: string;
        my_part_text: string;
      }[] = [];
      if (active) {
        const { data: respRows, error: respErr } = await supabase
          .from('conflict_responses')
          .select('id, user_id, feel_text, need_text, my_part_text')
          .eq('session_id', active.id);
        if (respErr) throw respErr;
        responses = respRows ?? [];
      }

      return { sessions: sessions ?? [], responses };
    },
  });

  const initiateSession = useMutation({
    mutationFn: async (mode: 'cooldown' | 'talk_now') => {
      const { error: rpcErr } = await supabase.rpc('initiate_conflict_session', {
        topic_text: topic,
        start_mode: mode,
      });
      if (rpcErr) throw rpcErr;
    },
    onSuccess: () => {
      setTopic('');
      void queryClient.invalidateQueries({ queryKey: ['conflict', coupleId] });
      void queryClient.invalidateQueries({ queryKey: ['daily-connection'] });
      void queryClient.invalidateQueries({ queryKey: ['bond-full', coupleId] });
    },
  });

  const extendCooldown = useMutation({
    mutationFn: async ({ sessionId, currentEnd }: { sessionId: string; currentEnd: string | null }) => {
      const baseMs = currentEnd ? Math.max(Date.now(), new Date(currentEnd).getTime()) : Date.now();
      const nextEnd = new Date(baseMs + 10 * 60_000).toISOString();
      const { error: updErr } = await supabase
        .from('conflict_sessions')
        .update({ cooldown_ends_at: nextEnd })
        .eq('id', sessionId);
      if (updErr) throw updErr;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['conflict', coupleId] }),
  });

  const markReady = useMutation({
    mutationFn: async (session: {
      id: string;
      initiated_by: string;
      creator_ready: boolean;
      partner_ready: boolean;
    }) => {
      const amCreator = session.initiated_by === userId;
      const nextCreator = amCreator ? true : session.creator_ready;
      const nextPartner = !amCreator ? true : session.partner_ready;
      const nextStatus = nextCreator && nextPartner ? 'active' : 'cooldown';

      const { error: updErr } = await supabase
        .from('conflict_sessions')
        .update({
          creator_ready: nextCreator,
          partner_ready: nextPartner,
          status: nextStatus,
        })
        .eq('id', session.id);
      if (updErr) throw updErr;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['conflict', coupleId] }),
  });

  const submitResponses = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!coupleId || !userId) throw new Error('Not signed in');
      if (!feelText.trim() || !needText.trim() || !myPartText.trim()) {
        throw new Error('Complete all 3 repair steps before submitting.');
      }
      const { error: insErr } = await supabase.from('conflict_responses').insert({
        session_id: sessionId,
        couple_id: coupleId,
        user_id: userId,
        feel_text: feelText.trim(),
        need_text: needText.trim(),
        my_part_text: myPartText.trim(),
      });
      if (insErr) throw insErr;
    },
    onSuccess: () => {
      setFeelText('');
      setNeedText('');
      setMyPartText('');
      void queryClient.invalidateQueries({ queryKey: ['conflict', coupleId] });
    },
  });

  const resolveSession = useMutation({
    mutationFn: async (sessionId: string) => {
      const { error: rpcErr } = await supabase.rpc('resolve_conflict_session', {
        sess_id: sessionId,
        notes_text: resolutionNotes,
      });
      if (rpcErr) throw rpcErr;
    },
    onSuccess: () => {
      setResolutionNotes('');
      void queryClient.invalidateQueries({ queryKey: ['conflict', coupleId] });
      void queryClient.invalidateQueries({ queryKey: ['daily-connection'] });
      void queryClient.invalidateQueries({ queryKey: ['bond-full', coupleId] });
    },
  });

  const sessions = conflictQuery.data?.sessions ?? [];
  const activeSession = sessions.find((s) => s.status !== 'resolved') ?? null;
  const resolvedSessions = sessions.filter((s) => s.status === 'resolved');
  const myResponse = conflictQuery.data?.responses.find((r) => r.user_id === userId) ?? null;
  const partnerResponse = conflictQuery.data?.responses.find((r) => r.user_id !== userId) ?? null;

  const remainingSeconds = activeSession?.cooldown_ends_at
    ? Math.max(0, Math.floor((new Date(activeSession.cooldown_ends_at).getTime() - nowMs) / 1000))
    : 0;
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;

  return (
    <ProfileShell title="Conflict Repair">
      {!coupleId ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.mutedText}>Pair with your partner first.</Text>
        </View>
      ) : conflictQuery.isLoading ? (
        <KnotSkeletonCard lines={4} />
      ) : activeSession ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.sectionTitle}>
            Active session{activeSession.topic ? `: ${activeSession.topic}` : ''}
          </Text>
          <Text style={profileStyles.mutedText}>
            Mode: {activeSession.status} · Pet is waiting calmly until resolved
          </Text>

          {activeSession.status === 'cooldown' ? (
            <View style={styles.cooldownBox}>
              <View style={styles.timerBadge}>
                <KnotIcon name="clock" size={18} color={knotTheme.coralInk} />
                <Text style={styles.timerText}>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </Text>
              </View>
              <Text style={profileStyles.mutedText}>
                Take a breath. Both tap Ready when calm to unlock the 3-step repair prompts.
              </Text>
              <View style={profileStyles.inlineActions}>
                <KnotButton
                  label="+10 min pause"
                  variant="secondary"
                  style={{ flex: 1 }}
                  onPress={() =>
                    void extendCooldown.mutateAsync({
                      sessionId: activeSession.id,
                      currentEnd: activeSession.cooldown_ends_at,
                    })
                  }
                />
                <KnotButton
                  label="I'm ready"
                  icon="check"
                  variant="primary"
                  style={{ flex: 1 }}
                  onPress={() => void markReady.mutateAsync(activeSession)}
                />
              </View>
            </View>
          ) : (
            <>
              {myResponse ? (
                <View style={profileStyles.itemCard}>
                  <Text style={profileStyles.sectionTitle}>Your 3 repair steps</Text>
                  <Text style={profileStyles.mutedText}>1. How I feel: {myResponse.feel_text}</Text>
                  <Text style={profileStyles.mutedText}>2. What I need: {myResponse.need_text}</Text>
                  <Text style={profileStyles.mutedText}>3. My part: {myResponse.my_part_text}</Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  <View style={profileStyles.inlineActions}>
                    {FEEL_STARTERS.map((s) => (
                      <Pressable key={s} style={profileStyles.chipButton} onPress={() => setFeelText(s + ' ')}>
                        <Text style={profileStyles.chipButtonText}>{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    style={profileStyles.input}
                    placeholder="1. When that happened, I felt..."
                    placeholderTextColor={knotTheme.textMuted}
                    value={feelText}
                    onChangeText={setFeelText}
                  />
                  <View style={profileStyles.inlineActions}>
                    {NEED_STARTERS.map((s) => (
                      <Pressable key={s} style={profileStyles.chipButton} onPress={() => setNeedText(s + ' ')}>
                        <Text style={profileStyles.chipButtonText}>{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    style={profileStyles.input}
                    placeholder="2. What I need from you right now is..."
                    placeholderTextColor={knotTheme.textMuted}
                    value={needText}
                    onChangeText={setNeedText}
                  />
                  <View style={profileStyles.inlineActions}>
                    {PART_STARTERS.map((s) => (
                      <Pressable key={s} style={profileStyles.chipButton} onPress={() => setMyPartText(s + ' ')}>
                        <Text style={profileStyles.chipButtonText}>{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    style={profileStyles.input}
                    placeholder="3. My part in this was..."
                    placeholderTextColor={knotTheme.textMuted}
                    value={myPartText}
                    onChangeText={setMyPartText}
                  />
                  <Pressable
                    style={profileStyles.primaryButton}
                    onPress={() =>
                      void submitResponses
                        .mutateAsync(activeSession.id)
                        .catch((err) => setError(formatSupabaseError(err, 'Failed')))
                    }>
                    <Text style={profileStyles.primaryButtonText}>Lock in my 3 steps</Text>
                  </Pressable>
                </View>
              )}

              {partnerResponse ? (
                <View style={[profileStyles.itemCard, { backgroundColor: knotTheme.coralTint }]}>
                  <Text style={profileStyles.sectionTitle}>{partnerName}&apos;s repair steps</Text>
                  <Text style={profileStyles.mutedText}>1. Felt: {partnerResponse.feel_text}</Text>
                  <Text style={profileStyles.mutedText}>2. Needs: {partnerResponse.need_text}</Text>
                  <Text style={profileStyles.mutedText}>3. Own part: {partnerResponse.my_part_text}</Text>
                </View>
              ) : (
                <Text style={profileStyles.mutedText}>
                  {partnerName}&apos;s 3 steps remain locked in Postgres until both submit.
                </Text>
              )}

              <TextInput
                style={profileStyles.input}
                placeholder="Shared agreement / takeaway (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={resolutionNotes}
                onChangeText={setResolutionNotes}
              />
              <Pressable
                style={profileStyles.primaryButton}
                onPress={() => void resolveSession.mutateAsync(activeSession.id)}>
                <Text style={profileStyles.primaryButtonText}>Mark conflict resolved (+Bond recovery)</Text>
              </Pressable>
            </>
          )}
        </View>
      ) : (
        <View style={profileStyles.card}>
          <Text style={profileStyles.sectionTitle}>Need a calm reset?</Text>
          <Text style={profileStyles.mutedText}>
            Pause for 20 minutes to cool down or start your 3-step repair prompts right away.
          </Text>
          <TextInput
            style={profileStyles.input}
            accessibilityLabel="Conflict topic"
            placeholder="Topic (optional, e.g., chores or plans)"
            placeholderTextColor={knotTheme.textMuted}
            value={topic}
            onChangeText={setTopic}
          />
          <View style={profileStyles.inlineActions}>
            <KnotButton
              label="Start 20m Cooldown"
              icon="clock"
              variant="primary"
              style={{ flex: 1 }}
              loading={initiateSession.isPending}
              onPress={() =>
                void initiateSession
                  .mutateAsync('cooldown')
                  .catch((err) => setError(formatSupabaseError(err, 'Failed')))
              }
            />
            <KnotButton
              label="Talk Now"
              variant="secondary"
              style={{ flex: 1 }}
              loading={initiateSession.isPending}
              onPress={() =>
                void initiateSession
                  .mutateAsync('talk_now')
                  .catch((err) => setError(formatSupabaseError(err, 'Failed')))
              }
            />
          </View>
        </View>
      )}

      {resolvedSessions.length >= 3 ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.sectionTitle}>Pattern check-in (rule-based)</Text>
          <Text style={profileStyles.mutedText}>
            You have resolved {resolvedSessions.length} conflict sessions together. Pick a calm moment
            this Sunday to review your top agreement notes.
          </Text>
        </View>
      ) : null}

      {error ? <KnotFeedbackBanner tone="error" message={error} /> : null}

      {resolvedSessions.length > 0 ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.sectionTitle}>Past resolved sessions</Text>
          {resolvedSessions.map((item) => (
            <View key={item.id} style={profileStyles.itemCard}>
              <Text style={styles.itemTitle}>{item.topic ?? 'Check-in reset'}</Text>
              <Text style={profileStyles.mutedText}>
                {(item.resolved_at ?? item.created_at).slice(0, 10)} ·{' '}
                {formatDurationMinutes(item.created_at, item.resolved_at)}
                {item.resolution_notes ? ` · "${item.resolution_notes}"` : ''}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  cooldownBox: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: knotTheme.coralSoftBorder,
  },
  timerText: {
    ...knotTabularNumbers,
    fontSize: 34,
    fontWeight: '800',
    color: knotTheme.coralInk,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
});
