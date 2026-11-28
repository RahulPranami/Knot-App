import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { KnotButton, KnotEmptyState, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { syncAndroidWidget } from '@/lib/knotWidget';
import { useSupabaseClient } from '@/lib/supabase';
import { knotHitSlop, knotTheme } from '@/lib/theme';

const CHALLENGE_CATEGORIES = ['all', 'romance', 'gratitude', 'fun', 'adventure', 'intimacy', 'ldr'] as const;

/**
 * Spark hub: Love notes, filtered Spark challenges with reflections, and private Wish list (KNOT-035..037).
 */
export function SparkScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerId = coupleState?.partner?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const [noteMessage, setNoteMessage] = useState('');
  const [wishTitle, setWishTitle] = useState('');
  const [wishNotes, setWishNotes] = useState('');
  const [challengeCategory, setChallengeCategory] = useState<(typeof CHALLENGE_CATEGORIES)[number]>('all');
  const [reflectionDraft, setReflectionDraft] = useState('');
  const [sparkFeedback, setSparkFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sparkQuery = useQuery({
    queryKey: ['spark', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      if (!coupleId) return { notes: [], challenges: [], progress: [], wishes: [] };
      const [
        { data: notes, error: nErr },
        { data: challenges, error: cErr },
        { data: progress, error: pErr },
        { data: wishes, error: wErr },
      ] = await Promise.all([
        supabase
          .from('love_notes')
          .select('*')
          .eq('couple_id', coupleId)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase.from('spark_challenges').select('*'),
        supabase.from('couple_challenges').select('*').eq('couple_id', coupleId),
        supabase.from('wishes').select('*').eq('couple_id', coupleId).order('created_at', { ascending: false }),
      ]);
      if (nErr) throw nErr;
      if (cErr) throw cErr;
      if (pErr) throw pErr;
      if (wErr) throw wErr;
      return {
        notes: notes ?? [],
        challenges: challenges ?? [],
        progress: progress ?? [],
        wishes: wishes ?? [],
      };
    },
  });

  useEffect(() => {
    const topNote = sparkQuery.data?.notes?.[0];
    if (!coupleId || !topNote) return;
    syncAndroidWidget({
      noteSender: topNote.from_user === userId ? 'Note from You' : `Note from ${partnerName}`,
      noteText: topNote.message,
    });
  }, [coupleId, partnerName, sparkQuery.data?.notes, userId]);

  const sendLoveNote = useMutation({
    mutationFn: async () => {
      if (!coupleId || !userId || !partnerId) throw new Error('Partner required');
      if (!noteMessage.trim()) throw new Error('Write a short love note first');
      const { error: insErr } = await supabase.from('love_notes').insert({
        couple_id: coupleId,
        from_user: userId,
        to_user: partnerId,
        message: noteMessage.trim(),
      });
      if (insErr) throw insErr;
    },
    onSuccess: () => {
      setNoteMessage('');
      setSparkFeedback(`Love note delivered to ${partnerName}.`);
      void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] });
      void queryClient.invalidateQueries({ queryKey: ['tabs-unread-badges'] });
    },
  });

  const markNoteRead = useMutation({
    mutationFn: async (noteId: string) => {
      const { error: updErr } = await supabase
        .from('love_notes')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', noteId);
      if (updErr) throw updErr;
    },
    onSuccess: () => {
      setSparkFeedback(`Love note from ${partnerName} archived to your keepsakes.`);
      void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] });
      void queryClient.invalidateQueries({ queryKey: ['tabs-unread-badges'] });
    },
  });

  const toggleChallenge = useMutation({
    mutationFn: async ({
      challengeId,
      existing,
    }: {
      challengeId: string;
      existing?: { id: string; status: string };
    }) => {
      if (!coupleId) return;
      if (!existing) {
        const { error: insErr } = await supabase.from('couple_challenges').insert({
          couple_id: coupleId,
          challenge_id: challengeId,
          status: 'in_progress',
        });
        if (insErr) throw insErr;
      } else if (existing.status === 'in_progress') {
        const { error: updErr } = await supabase
          .from('couple_challenges')
          .update({
            status: 'done',
            completed_at: new Date().toISOString(),
            reflection: reflectionDraft.trim() || null,
          })
          .eq('id', existing.id);
        if (updErr) throw updErr;
      }
    },
    onSuccess: () => {
      setReflectionDraft('');
      void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] });
    },
  });

  const addWish = useMutation({
    mutationFn: async () => {
      if (!coupleId || !userId) throw new Error('Couple required');
      if (!wishTitle.trim()) throw new Error('Enter a wish item first');
      const { error: insErr } = await supabase.from('wishes').insert({
        couple_id: coupleId,
        user_id: userId,
        title: wishTitle.trim(),
        notes: wishNotes.trim() || null,
      });
      if (insErr) throw insErr;
      await supabase.rpc('match_couple_wishes');
    },
    onSuccess: () => {
      setWishTitle('');
      setWishNotes('');
      void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] });
    },
  });

  const progressMap = new Map(
    (sparkQuery.data?.progress ?? []).map((item) => [item.challenge_id, item]),
  );
  const filteredChallenges = (sparkQuery.data?.challenges ?? []).filter(
    (ch) => challengeCategory === 'all' || ch.category === challengeCategory,
  );

  return (
    <ProfileShell title="Spark & Romance">
      {!coupleId ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.mutedText}>Pair with your partner first.</Text>
        </View>
      ) : sparkQuery.isLoading ? (
        <KnotSkeletonCard lines={4} />
      ) : (
        <>
          {sparkFeedback ? <KnotFeedbackBanner tone="success" message={sparkFeedback} /> : null}

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Send a Love Note</Text>
            <TextInput
              style={profileStyles.input}
              accessibilityLabel={`Love note for ${partnerName}`}
              placeholder={`Write something sweet for ${partnerName}...`}
              placeholderTextColor={knotTheme.textMuted}
              value={noteMessage}
              onChangeText={setNoteMessage}
            />
            <KnotButton
              label="Send Love Note"
              icon="heart"
              iconPosition="right"
              variant="accent"
              loading={sendLoveNote.isPending}
              onPress={() =>
                void sendLoveNote
                  .mutateAsync()
                  .catch((err) => setError(formatSupabaseError(err, 'Failed')))
              }
            />

            {(sparkQuery.data?.notes ?? []).length === 0 ? (
              <KnotEmptyState
                icon="heart"
                title="No love notes yet"
                description={`Brighten ${partnerName}'s day with a short note — it also updates the Android home widget.`}
              />
            ) : (
              (sparkQuery.data?.notes ?? []).slice(0, 5).map((note) => {
                const incoming = note.to_user === userId;
                return (
                  <View key={note.id} style={profileStyles.itemCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={profileStyles.mutedText}>
                        {incoming ? `From ${partnerName}` : `To ${partnerName}`} ·{' '}
                        {note.is_read ? 'Opened' : 'Unread'}
                      </Text>
                      {note.is_read ? (
                        <KnotIcon name="check" size={13} color={knotTheme.success} />
                      ) : null}
                    </View>
                    <Text style={{ color: knotTheme.textPrimary, fontSize: 14 }}>{note.message}</Text>
                    {incoming && !note.is_read ? (
                      <Pressable
                        hitSlop={knotHitSlop}
                        accessibilityRole="button"
                        style={({ pressed }) => [profileStyles.chipButton, pressed && { opacity: 0.8 }]}
                        onPress={() => void markNoteRead.mutateAsync(note.id)}>
                        <Text style={profileStyles.chipButtonText}>Open &amp; keep note</Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Private Wish List (mutual match)</Text>
            <Text style={profileStyles.mutedText}>
              Items stay hidden from {partnerName} until you both add a matching wish.
            </Text>
            <TextInput
              style={profileStyles.input}
              placeholder="Add a private wish (e.g., Sunset picnic)"
              placeholderTextColor={knotTheme.textMuted}
              value={wishTitle}
              onChangeText={setWishTitle}
            />
            <TextInput
              style={profileStyles.input}
              placeholder="Note (optional)"
              placeholderTextColor={knotTheme.textMuted}
              value={wishNotes}
              onChangeText={setWishNotes}
            />
            <Pressable
              style={profileStyles.secondaryButton}
              onPress={() =>
                void addWish
                  .mutateAsync()
                  .catch((err) => setError(formatSupabaseError(err, 'Failed')))
              }>
              <Text style={profileStyles.secondaryButtonText}>Save &amp; check for match</Text>
            </Pressable>

            {(sparkQuery.data?.wishes ?? []).map((wish) => (
              <View key={wish.id} style={[profileStyles.itemCard, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <KnotIcon
                  name={wish.is_matched ? 'sparkles' : 'lock'}
                  size={16}
                  color={wish.is_matched ? knotTheme.coralInk : knotTheme.plum}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                    {wish.is_matched ? 'Match: ' : 'Private: '}
                    {wish.title}
                  </Text>
                  {wish.notes ? <Text style={profileStyles.mutedText}>{wish.notes}</Text> : null}
                </View>
              </View>
            ))}
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Spark Challenges</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {CHALLENGE_CATEGORIES.map((cat) => {
                const active = challengeCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    style={[profileStyles.chipButton, active && styles.activeChip]}
                    onPress={() => setChallengeCategory(cat)}>
                    <Text style={[profileStyles.chipButtonText, active && styles.activeChipText]}>
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <TextInput
              style={profileStyles.input}
              placeholder="Completion reflection note (optional)"
              placeholderTextColor={knotTheme.textMuted}
              value={reflectionDraft}
              onChangeText={setReflectionDraft}
            />
            {filteredChallenges.map((ch) => {
              const prog = progressMap.get(ch.id);
              const done = Boolean(prog && prog.status !== 'in_progress');
              return (
                <View key={ch.id} style={profileStyles.itemCard}>
                  <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                    {ch.title} · {ch.category}
                  </Text>
                  <Text style={profileStyles.mutedText}>{ch.description}</Text>
                  {prog?.reflection ? (
                    <Text style={profileStyles.statusText}>Note: {prog.reflection}</Text>
                  ) : null}
                  <Pressable
                    hitSlop={knotHitSlop}
                    style={[profileStyles.chipButton, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}
                    onPress={() =>
                      void toggleChallenge.mutateAsync({ challengeId: ch.id, existing: prog })
                    }>
                    <Text style={profileStyles.chipButtonText}>
                      {!prog
                        ? 'Start challenge'
                        : prog.status === 'in_progress'
                          ? 'Mark completed'
                          : 'Completed'}
                    </Text>
                    {done ? <KnotIcon name="check" size={14} color={knotTheme.success} /> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </>
      )}

      {error ? <KnotFeedbackBanner tone="error" message={error} /> : null}
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    gap: 8,
  },
  activeChip: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  activeChipText: {
    color: knotTheme.surface,
  },
});
