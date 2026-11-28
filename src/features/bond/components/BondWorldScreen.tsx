import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BondWorldScene } from '@/components/BondWorldScene';
import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import { KnotButton, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import { useDailyConnection } from '@/features/connect/api/useDailyConnection';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { evaluateBondGuidance, type PetMood, type TreeStage } from '@/lib/bondEngine';
import { subscribeSharedPostgresChannel } from '@/lib/realtime';
import { useSupabaseClient } from '@/lib/supabase';
import { knotHitSlop, knotTheme } from '@/lib/theme';
import type { TablesInsert } from '@/types/database.types';

const PET_TYPES: { id: 'cat' | 'dog' | 'fox' | 'bunny'; label: string }[] = [
  { id: 'cat', label: 'Cat' },
  { id: 'dog', label: 'Dog' },
  { id: 'fox', label: 'Fox' },
  { id: 'bunny', label: 'Bunny' },
];

const PET_ACTIONS: { id: 'feed' | 'cuddle' | 'play' | 'sleep' | 'bathe'; label: string; icon: KnotIconName }[] = [
  { id: 'feed', label: 'Feed', icon: 'heart' },
  { id: 'cuddle', label: 'Cuddle', icon: 'smile' },
  { id: 'play', label: 'Play', icon: 'play' },
  { id: 'sleep', label: 'Rest', icon: 'moon' },
  { id: 'bathe', label: 'Bathe', icon: 'droplets' },
];

/**
 * Full-screen Bond World (KNOT-065, KNOT-066, KNOT-068, KNOT-075):
 * Interactive House + Tree + Pet scene, Realtime pet choose & character-by-character naming onboarding,
 * and the 8-signal "This week" Bond Score checklist.
 */
export function BondWorldScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const { todayQuery, interactPet } = useDailyConnection(coupleId);
  const [petNameDraft, setPetNameDraft] = useState('');
  const [liveOnboardingName, setLiveOnboardingName] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!coupleId) return;
    const releaseDbChannel = subscribeSharedPostgresChannel(
      supabase,
      `bond-world-db-${coupleId}`,
      (channel) =>
        channel
          .on('postgres_changes', { event: '*', schema: 'public', table: 'bond_onboarding' }, () => {
            void queryClient.invalidateQueries({ queryKey: ['bond-full', coupleId] });
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'bond_worlds' }, () => {
            void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId] });
            void queryClient.invalidateQueries({ queryKey: ['bond-full', coupleId] });
          }),
    );

    const broadcastChannel = supabase
      .channel(`bond-world-${coupleId}`)
      .on('broadcast', { event: 'pet-name-typing' }, ({ payload }) => {
        if (typeof payload?.name === 'string' && payload?.sender !== userId) {
          setLiveOnboardingName(payload.name);
        }
      })
      .subscribe();

    typingChannelRef.current = broadcastChannel;
    return () => {
      typingChannelRef.current = null;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      releaseDbChannel();
      void supabase.removeChannel(broadcastChannel).catch(() => {});
    };
  }, [coupleId, queryClient, supabase, userId]);

  const bondQuery = useQuery({
    queryKey: ['bond-full', coupleId, userId],
    enabled: Boolean(coupleId && userId),
    queryFn: async () => {
      if (!coupleId || !userId) return null;
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const [
        { data: members },
        { data: onboarding },
        { count: answersWeek },
        { count: petWeek },
        { count: journalWeek },
        { count: notesWeek },
        { count: eventsWeek },
        { count: datesWeek },
        { count: resolvedConflicts },
      ] = await Promise.all([
        supabase.from('couple_members').select('user_id, role').eq('couple_id', coupleId),
        supabase.from('bond_onboarding').select('*').eq('couple_id', coupleId).maybeSingle(),
        supabase
          .from('question_answers')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId)
          .gte('answered_at', weekAgo),
        supabase
          .from('pet_interactions')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId)
          .gte('created_at', weekAgo),
        supabase
          .from('journal_entries')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId)
          .gte('created_at', weekAgo),
        supabase
          .from('love_notes')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId)
          .gte('created_at', weekAgo),
        supabase
          .from('events')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId)
          .gte('created_at', weekAgo),
        supabase
          .from('completed_dates')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId)
          .gte('completed_at', weekAgo),
        supabase
          .from('conflict_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('couple_id', coupleId)
          .eq('status', 'resolved')
          .gte('resolved_at', weekAgo),
      ]);

      const myRole = members?.find((m) => m.user_id === userId)?.role ?? 'creator';
      return {
        isCreator: myRole === 'creator',
        onboarding,
        counts: {
          answersWeek: answersWeek ?? 0,
          petWeek: petWeek ?? 0,
          journalWeek: journalWeek ?? 0,
          notesWeek: notesWeek ?? 0,
          eventsWeek: eventsWeek ?? 0,
          datesWeek: datesWeek ?? 0,
          resolvedConflicts: resolvedConflicts ?? 0,
        },
      };
    },
  });

  const updateOnboarding = useMutation({
    mutationFn: async (patch: {
      petType?: 'cat' | 'dog' | 'fox' | 'bunny';
      draftName?: string;
      confirm?: boolean;
    }) => {
      if (!coupleId || !bondQuery.data) throw new Error('Pair first');
      const isCreator = bondQuery.data.isCreator;
      const existing = bondQuery.data.onboarding;
      const payload: TablesInsert<'bond_onboarding'> = {
        couple_id: coupleId,
        creator_pet: isCreator ? (patch.petType ?? existing?.creator_pet ?? 'cat') : (existing?.creator_pet ?? null),
        partner_pet: !isCreator ? (patch.petType ?? existing?.partner_pet ?? 'cat') : (existing?.partner_pet ?? null),
        draft_name: patch.draftName !== undefined ? patch.draftName : (existing?.draft_name ?? 'Mochi'),
        creator_confirmed: isCreator ? (patch.confirm ?? existing?.creator_confirmed ?? false) : (existing?.creator_confirmed ?? false),
        partner_confirmed: !isCreator ? (patch.confirm ?? existing?.partner_confirmed ?? false) : (existing?.partner_confirmed ?? false),
      };

      const bothConfirmed = Boolean(payload.creator_confirmed && payload.partner_confirmed);
      if (bothConfirmed) {
        payload.completed_at = new Date().toISOString();
      }

      const { error } = await supabase.from('bond_onboarding').upsert(payload);
      if (error) throw error;

      if (bothConfirmed) {
        const finalType = String(payload.partner_pet || payload.creator_pet || 'cat');
        const finalName = String(payload.draft_name || 'Mochi').trim() || 'Mochi';
        await supabase
          .from('bond_worlds')
          .update({
            pet_type: finalType,
            pet_name: finalName,
            updated_at: new Date().toISOString(),
          })
          .eq('couple_id', coupleId);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bond-full', coupleId] });
      void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId] });
    },
    onError: (err) => setFeedback(formatSupabaseError(err, 'Could not update Bond setup.')),
  });

  const renamePet = useMutation({
    mutationFn: async () => {
      if (!coupleId || !petNameDraft.trim()) throw new Error('Enter a pet name.');
      const { error } = await supabase
        .from('bond_worlds')
        .update({ pet_name: petNameDraft.trim(), updated_at: new Date().toISOString() })
        .eq('couple_id', coupleId);
      if (error) throw error;
    },
    onSuccess: () => {
      setPetNameDraft('');
      setFeedback('Pet name updated.');
      void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId] });
    },
    onError: (err) => setFeedback(formatSupabaseError(err, 'Could not rename pet.')),
  });

  if (!coupleId) {
    return (
      <ProfileShell title="Bond World">
        <View style={profileStyles.card}>
          <Text style={profileStyles.mutedText}>Link with your partner first to unlock Bond World.</Text>
        </View>
      </ProfileShell>
    );
  }

  const bundle = todayQuery.data;
  const bondWorld = bundle?.bondWorld;
  const petName = bondWorld?.pet_name ?? 'Mochi';
  const rawPetType = bondWorld?.pet_type ?? 'cat';
  const petType: 'cat' | 'dog' | 'fox' | 'bunny' =
    rawPetType === 'dog' || rawPetType === 'fox' || rawPetType === 'bunny' ? rawPetType : 'cat';
  const rawTreeStage = bondWorld?.tree_stage ?? 'sprout';
  const treeStage: TreeStage =
    rawTreeStage === 'seed' ||
    rawTreeStage === 'sapling' ||
    rawTreeStage === 'young' ||
    rawTreeStage === 'flowering' ||
    rawTreeStage === 'full' ||
    rawTreeStage === 'ancient'
      ? rawTreeStage
      : 'sprout';
  const bondScore = bondWorld?.bond_score ?? 72;
  const petMood = (bondWorld?.pet_mood ?? 'content') as PetMood;
  const inConflict = bondWorld?.in_conflict ?? false;
  const streakCount = bundle?.streak?.current_streak ?? 0;

  const guidance = evaluateBondGuidance({
    score: bondScore,
    inConflict,
    petMood,
    petName,
    answeredToday: Boolean(bundle?.myAnswer),
    partnerAnsweredToday: Boolean(bundle?.partnerAnswer),
    streak: streakCount,
  });

  const ob = bondQuery.data?.onboarding;
  const isCreator = bondQuery.data?.isCreator ?? true;
  const mySelectedPet = ((isCreator ? ob?.creator_pet : ob?.partner_pet) ?? petType) as
    | 'cat'
    | 'dog'
    | 'fox'
    | 'bunny';
  const partnerSelectedPet = isCreator ? ob?.partner_pet : ob?.creator_pet;
  const myConfirmed = isCreator ? ob?.creator_confirmed : ob?.partner_confirmed;
  const partnerConfirmed = isCreator ? ob?.partner_confirmed : ob?.creator_confirmed;

  const counts = bondQuery.data?.counts;
  const signals = [
    { key: 'dq', label: 'Daily question check-in this week', done: (counts?.answersWeek ?? 0) > 0 },
    { key: 'streak', label: `Active streak (${streakCount} days)`, done: streakCount > 0 },
    { key: 'pet', label: `Pet care sessions (${counts?.petWeek ?? 0})`, done: (counts?.petWeek ?? 0) > 0 },
    { key: 'journal', label: 'Shared or private reflection', done: (counts?.journalWeek ?? 0) > 0 },
    { key: 'note', label: 'Sent or received a love note', done: (counts?.notesWeek ?? 0) > 0 },
    { key: 'plan', label: 'Upcoming plan on shared calendar', done: (counts?.eventsWeek ?? 0) > 0 },
    { key: 'date', label: 'Completed a planned date idea', done: (counts?.datesWeek ?? 0) > 0 },
    {
      key: 'repair',
      label: inConflict ? 'Resolve open conflict session' : 'Calm home (no active storm)',
      done: !inConflict || (counts?.resolvedConflicts ?? 0) > 0,
    },
  ];

  return (
    <ProfileShell title="Bond World">
      {bondQuery.isLoading ? (
        <KnotSkeletonCard lines={4} />
      ) : (
        <>
          <View style={profileStyles.card}>
            <View style={profileStyles.itemRow}>
              <Text style={profileStyles.sectionTitle}>{petName}&apos;s home</Text>
              <Text style={styles.scoreBadge}>{treeStage} tree</Text>
            </View>
            <View style={styles.sceneContainer}>
              <BondWorldScene
                houseState={guidance.houseState}
                treeStage={treeStage}
                petType={petType}
                petMood={petMood}
                isLdr={Boolean(coupleState?.couple?.is_long_distance)}
                width={300}
                height={156}
              />
            </View>
            <Text style={styles.moodCaption}>{guidance.moodLabel}</Text>
            <Text style={profileStyles.mutedText}>{guidance.houseLabel}</Text>
            <Text style={styles.tipBox}>{guidance.suggestion}</Text>

            <View style={profileStyles.inlineActions}>
              {PET_ACTIONS.map((act) => (
                <Pressable
                  key={act.id}
                  hitSlop={knotHitSlop}
                  accessibilityRole="button"
                  accessibilityLabel={`${act.label} ${petName}`}
                  style={({ pressed }) => [
                    styles.actionChip,
                    pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] },
                  ]}
                  disabled={interactPet.isPending}
                  onPress={() => void interactPet.mutateAsync(act.id)}>
                  <KnotIcon name={act.icon} size={14} color={knotTheme.plumDeep} />
                  <Text style={profileStyles.chipButtonText}>{act.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {!ob?.completed_at ? (
            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>Realtime pet onboarding (KNOT-065/066)</Text>
              <Text style={profileStyles.mutedText}>
                Both you and {partnerName} pick your companion and confirm the live name below.
              </Text>
              <View style={profileStyles.inlineActions}>
                {PET_TYPES.map((pet) => {
                  const active = mySelectedPet === pet.id;
                  return (
                    <Pressable
                      key={pet.id}
                      style={[profileStyles.chipButton, active && styles.activeChip]}
                      onPress={() => void updateOnboarding.mutateAsync({ petType: pet.id })}>
                      <Text style={[profileStyles.chipButtonText, active && styles.activeChipText]}>
                        {pet.label}
                        {partnerSelectedPet === pet.id ? ` (${partnerName})` : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                style={profileStyles.input}
                placeholder="Type shared pet name live..."
                placeholderTextColor={knotTheme.textMuted}
                value={liveOnboardingName ?? ob?.draft_name ?? 'Mochi'}
                onChangeText={(text) => {
                  setLiveOnboardingName(text);
                  void typingChannelRef.current?.send({
                    type: 'broadcast',
                    event: 'pet-name-typing',
                    payload: { name: text, sender: userId },
                  });
                  if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                  debounceTimerRef.current = setTimeout(() => {
                    void updateOnboarding.mutate({ draftName: text });
                  }, 300);
                }}
              />
              <Text style={profileStyles.mutedText}>
                You: {myConfirmed ? 'Confirmed' : 'Pending'} · {partnerName}:{' '}
                {partnerConfirmed ? 'Confirmed' : 'Pending'}
              </Text>
              <KnotButton
                label={myConfirmed ? 'Confirmed — waiting on partner' : 'Confirm companion & name'}
                icon="check"
                variant="primary"
                loading={updateOnboarding.isPending}
                onPress={() => void updateOnboarding.mutateAsync({ confirm: true })}
              />
            </View>
          ) : null}

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>This week&apos;s 8 Bond signals (KNOT-075)</Text>
            {signals.map((sig) => (
              <View key={sig.key} style={styles.signalRow}>
                <KnotIcon
                  name={sig.done ? 'check' : 'alert'}
                  size={15}
                  color={sig.done ? knotTheme.success : knotTheme.textMuted}
                />
                <Text style={[styles.signalText, !sig.done && { color: knotTheme.textSecondary }]}>
                  {sig.label}
                </Text>
              </View>
            ))}
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Rename {petName}</Text>
            <TextInput
              style={profileStyles.input}
              accessibilityLabel="New companion name"
              placeholder="New companion name"
              placeholderTextColor={knotTheme.textMuted}
              value={petNameDraft}
              onChangeText={setPetNameDraft}
            />
            <KnotButton
              label="Update pet name"
              variant="secondary"
              loading={renamePet.isPending}
              onPress={() => void renamePet.mutateAsync()}
            />
            {feedback ? <KnotFeedbackBanner tone="info" message={feedback} /> : null}
          </View>
        </>
      )}
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  sceneContainer: {
    alignItems: 'center',
  },
  scoreBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.coralInk,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    textTransform: 'capitalize',
    overflow: 'hidden',
  },
  moodCaption: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  tipBox: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
    backgroundColor: knotTheme.surfaceMuted,
    padding: 10,
    borderRadius: 10,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surfaceMuted,
  },
  activeChip: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  activeChipText: {
    color: knotTheme.surface,
  },
  signalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  signalText: {
    fontSize: 13,
    fontWeight: '600',
    color: knotTheme.plumDeep,
  },
});
