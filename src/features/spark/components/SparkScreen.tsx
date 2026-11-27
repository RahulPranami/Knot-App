import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import { syncAndroidWidget } from '@/lib/knotWidget';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';

/**
 * Spark hub: Love notes, Spark challenges, and private Wish list with mutual match reveal (KNOT-035..037).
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
      void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] });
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
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] }),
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
          .update({ status: 'done', completed_at: new Date().toISOString() })
          .eq('id', existing.id);
        if (updErr) throw updErr;
      }
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] }),
  });

  const addWish = useMutation({
    mutationFn: async () => {
      if (!coupleId || !userId) throw new Error('Couple required');
      if (!wishTitle.trim()) throw new Error('Enter a wish item first');
      const { error: insErr } = await supabase.from('wishes').insert({
        couple_id: coupleId,
        user_id: userId,
        title: wishTitle.trim(),
      });
      if (insErr) throw insErr;
      await supabase.rpc('match_couple_wishes');
    },
    onSuccess: () => {
      setWishTitle('');
      void queryClient.invalidateQueries({ queryKey: ['spark', coupleId] });
    },
  });

  const progressMap = new Map(
    (sparkQuery.data?.progress ?? []).map((item) => [item.challenge_id, item]),
  );

  return (
    <ProfileShell title="Spark & Romance">
      {!coupleId ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.mutedText}>Pair with your partner first.</Text>
        </View>
      ) : sparkQuery.isLoading ? (
        <ActivityIndicator size="small" color={knotTheme.plum} />
      ) : (
        <>
          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Send a Love Note</Text>
            <TextInput
              style={profileStyles.input}
              placeholder={`Write something sweet for ${partnerName}...`}
              placeholderTextColor={knotTheme.textMuted}
              value={noteMessage}
              onChangeText={setNoteMessage}
            />
            <Pressable
              style={[profileStyles.primaryButton, { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }]}
              onPress={() =>
                void sendLoveNote
                  .mutateAsync()
                  .catch((err) => setError(formatSupabaseError(err, 'Failed')))
              }>
              <Text style={profileStyles.primaryButtonText}>Send Love Note</Text>
              <KnotIcon name="heart" size={16} color="#FFFFFF" filled />
            </Pressable>

            {(sparkQuery.data?.notes ?? []).slice(0, 5).map((note) => {
              const incoming = note.to_user === userId;
              return (
                <View key={note.id} style={profileStyles.itemCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={profileStyles.mutedText}>
                      {incoming ? `From ${partnerName}` : `To ${partnerName}`} ·{' '}
                      {note.is_read ? 'Read' : 'Unread'}
                    </Text>
                    {note.is_read ? (
                      <KnotIcon name="check" size={13} color={knotTheme.success} />
                    ) : null}
                  </View>
                  <Text style={{ color: knotTheme.textPrimary, fontSize: 14 }}>{note.message}</Text>
                  {incoming && !note.is_read ? (
                    <Pressable
                      style={profileStyles.chipButton}
                      onPress={() => void markNoteRead.mutateAsync(note.id)}>
                      <Text style={profileStyles.chipButtonText}>Mark opened</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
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
                  color={wish.is_matched ? knotTheme.coral : knotTheme.plum}
                />
                <Text style={{ fontWeight: '700', color: knotTheme.plumDeep, flex: 1 }}>
                  {wish.is_matched ? 'Match: ' : 'Private: '}
                  {wish.title}
                </Text>
              </View>
            ))}
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Spark Challenges</Text>
            {(sparkQuery.data?.challenges ?? []).map((ch) => {
              const prog = progressMap.get(ch.id);
              const done = Boolean(prog && prog.status !== 'in_progress');
              return (
                <View key={ch.id} style={profileStyles.itemCard}>
                  <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>{ch.title}</Text>
                  <Text style={profileStyles.mutedText}>{ch.description}</Text>
                  <Pressable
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

      {error ? <Text style={profileStyles.errorText}>{error}</Text> : null}
    </ProfileShell>
  );
}
