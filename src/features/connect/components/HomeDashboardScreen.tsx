import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabHeader } from '@/components/AppTabHeader';
import { BondWorldScene } from '@/components/BondWorldScene';
import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import {
  evaluateBondGuidance,
  type PetMood,
  type TreeStage,
} from '@/lib/bondEngine';
import { evaluateCycleState } from '@/lib/cycleEngine';
import { syncAndroidWidget } from '@/lib/knotWidget';
import { scheduleDailyEveningReminder } from '@/lib/notifications';
import { useSupabaseClient } from '@/lib/supabase';
import { knotHitSlop, knotTabularNumbers, knotTheme } from '@/lib/theme';
import { useDailyConnection } from '../api/useDailyConnection';

const REACTIONS: { id: string; icon: KnotIconName; label: string }[] = [
  { id: 'heart', icon: 'heart', label: 'Love' },
  { id: 'smile', icon: 'smile', label: 'Soft' },
  { id: 'laugh', icon: 'laugh', label: 'Laugh' },
  { id: 'sparkles', icon: 'sparkles', label: 'Spark' },
];

/**
 * Home tab: deterministic Bond World status + Streak + Daily Question locked reveal.
 */
export function HomeDashboardScreen() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const supabase = useSupabaseClient();
  const { data: coupleState, isLoading: isCoupleLoading } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerId = coupleState?.partner?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const { todayQuery, submitAnswer, reactToAnswer } = useDailyConnection(coupleId);
  const [answerDraft, setAnswerDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const partnerCycleQuery = useQuery({
    queryKey: ['home-partner-cycle', partnerId],
    enabled: Boolean(partnerId),
    queryFn: async () => {
      if (!partnerId) return null;
      const [{ data: settings }, { data: logs }] = await Promise.all([
        supabase.from('cycle_settings').select('*').eq('user_id', partnerId).maybeSingle(),
        supabase
          .from('cycle_logs')
          .select('log_date, is_period')
          .eq('user_id', partnerId)
          .eq('is_period', true)
          .order('log_date', { ascending: false })
          .limit(6),
      ]);
      if (!settings?.share_phase) return null;
      const starts = (logs ?? []).map((item) => item.log_date);
      return evaluateCycleState({
        lastPeriodStart: starts[0] ?? null,
        avgCycleLength: settings.avg_cycle_length,
        avgPeriodLength: settings.avg_period_length,
        loggedCyclesCount: starts.length,
      });
    },
  });

  const bundle = todayQuery.data;
  const myAnswer = bundle?.myAnswer ?? null;
  const partnerAnswer = bundle?.partnerAnswer ?? null;
  const streakCount = bundle?.streak?.current_streak ?? 0;
  const petName = bundle?.bondWorld?.pet_name ?? 'Mochi';
  const rawPetType = bundle?.bondWorld?.pet_type ?? 'cat';
  const petType: 'cat' | 'dog' | 'fox' | 'bunny' =
    rawPetType === 'dog' || rawPetType === 'fox' || rawPetType === 'bunny' ? rawPetType : 'cat';
  const rawTreeStage = bundle?.bondWorld?.tree_stage ?? 'sprout';
  const treeStage: TreeStage =
    rawTreeStage === 'seed' ||
    rawTreeStage === 'sapling' ||
    rawTreeStage === 'young' ||
    rawTreeStage === 'flowering' ||
    rawTreeStage === 'full' ||
    rawTreeStage === 'ancient'
      ? rawTreeStage
      : 'sprout';
  const bondScore = bundle?.bondWorld?.bond_score ?? 72;
  const petMood = (bundle?.bondWorld?.pet_mood ?? 'content') as PetMood;
  const inConflict = bundle?.bondWorld?.in_conflict ?? false;

  const guidance = evaluateBondGuidance({
    score: bondScore,
    inConflict,
    petMood,
    petName,
    answeredToday: Boolean(myAnswer),
    partnerAnsweredToday: Boolean(partnerAnswer),
    streak: streakCount,
  });

  const treeLabel = `${treeStage.charAt(0).toUpperCase()}${treeStage.slice(1)} tree`;

  useEffect(() => {
    if (!coupleId) return;
    syncAndroidWidget({
      title: `Knot · ${partnerName}`,
      mood: guidance.moodLabel,
      streak: String(streakCount),
      prompt: bundle?.question?.text ?? 'Open Knot to answer today’s question together.',
      petName,
      treeLabel,
      houseLabel: guidance.houseLabel,
    });
    if (bundle?.question && !myAnswer) {
      void scheduleDailyEveningReminder().catch(() => {});
    }
  }, [
    bundle?.question,
    coupleId,
    guidance.houseLabel,
    guidance.moodLabel,
    myAnswer,
    partnerName,
    petName,
    streakCount,
    treeLabel,
  ]);

  if (isCoupleLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
        <AppTabHeader title="Knot" subtitle="Home" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={knotTheme.plum} />
        </View>
      </SafeAreaView>
    );
  }

  if (!coupleId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
        <AppTabHeader title="Knot" subtitle="Connect partner" />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <PartnerLinkingCard />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const handleSubmit = async () => {
    if (!bundle?.dailyQuestion) return;
    if (!answerDraft.trim()) {
      setFormError('Write your answer before submitting.');
      return;
    }
    setFormError(null);
    try {
      await submitAnswer.mutateAsync({
        dqId: bundle.dailyQuestion.id,
        answer: answerDraft.trim(),
      });
      setAnswerDraft('');
    } catch (err) {
      setFormError(formatSupabaseError(err, 'Unable to submit your answer.'));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
      <AppTabHeader title="Knot" subtitle={`With ${partnerName}`} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open Bond World. ${guidance.moodLabel}. ${guidance.houseLabel}.`}
          style={({ pressed }) => [
            styles.bondCard,
            pressed && styles.pressedCard,
          ]}
          onPress={() => router.push('/modules/bond')}>
          <View style={styles.bondHeader}>
            <View style={styles.bondMeta}>
              <Text style={styles.bondTitle}>{guidance.moodLabel}</Text>
              <Text style={styles.bondSubtitle}>
                {guidance.houseLabel} · Tap for Bond World
              </Text>
            </View>
            <View style={styles.streakPill}>
              <KnotIcon name="flame" size={14} color={knotTheme.coralInk} filled />
              <Text style={styles.streakText}>{streakCount}</Text>
            </View>
          </View>
          <View style={styles.sceneWrap}>
            <BondWorldScene
              houseState={guidance.houseState}
              treeStage={treeStage}
              petType={petType}
              petMood={petMood}
              isLdr={Boolean(coupleState?.couple?.is_long_distance)}
              width={296}
              height={144}
            />
          </View>
          <Text style={styles.guidanceText}>{guidance.suggestion}</Text>
        </Pressable>

        {partnerCycleQuery.data ? (
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.card, pressed && styles.pressedCard]}
            onPress={() => router.push('/modules/cycle')}>
            <View style={styles.questionHeader}>
              <Text style={styles.sectionTitle}>{partnerName}&apos;s cycle rhythm</Text>
              <Text style={styles.categoryPill}>{partnerCycleQuery.data.phase}</Text>
            </View>
            <Text style={styles.lockedSubtitle}>{partnerCycleQuery.data.partnerSupportTip}</Text>
          </Pressable>
        ) : null}

        <View style={styles.card}>
          <View style={styles.questionHeader}>
            <Text style={styles.sectionTitle}>Today&apos;s question</Text>
            {bundle?.question ? (
              <Text style={styles.categoryPill}>
                {bundle.question.category} · {bundle.question.difficulty}
              </Text>
            ) : null}
          </View>

          {todayQuery.isLoading ? (
            <KnotSkeletonCard lines={3} />
          ) : todayQuery.error ? (
            <Text style={styles.errorText}>
              {formatSupabaseError(todayQuery.error, 'Could not load today’s question.')}
            </Text>
          ) : bundle?.question ? (
            <>
              <Text style={styles.questionPrompt}>{bundle.question.text}</Text>

              {myAnswer ? (
                <View style={styles.answersWrap}>
                  <View style={styles.answerBox}>
                    <Text style={styles.answerAuthor}>Your answer</Text>
                    <Text style={styles.answerBody}>{myAnswer.answer}</Text>
                  </View>

                  {partnerAnswer ? (
                    <Animated.View
                      entering={reducedMotion ? undefined : FadeInDown.duration(260)}
                      style={[styles.answerBox, styles.partnerAnswerBox]}>
                      <Text style={styles.answerAuthor}>{partnerName}&apos;s answer</Text>
                      <Text style={styles.answerBody}>{partnerAnswer.answer}</Text>
                      <View style={styles.reactionRow}>
                        {REACTIONS.map((item) => {
                          const selected = partnerAnswer.reaction === item.id;
                          return (
                            <Pressable
                              key={item.id}
                              hitSlop={knotHitSlop}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              accessibilityLabel={item.label}
                              style={({ pressed }) => [
                                styles.reactionChip,
                                selected && styles.reactionChipSelected,
                                pressed && { transform: [{ scale: 0.94 }] },
                              ]}
                              onPress={() =>
                                void reactToAnswer.mutateAsync({
                                  answerId: partnerAnswer.id,
                                  reaction: item.id,
                                })
                              }>
                              <KnotIcon
                                name={item.icon}
                                size={16}
                                color={selected ? knotTheme.coralInk : knotTheme.plum}
                                filled={selected}
                              />
                            </Pressable>
                          );
                        })}
                      </View>
                    </Animated.View>
                  ) : (
                    <View style={styles.lockedBox}>
                      <Text style={styles.lockedTitle}>Partner answer locked</Text>
                      <Text style={styles.lockedSubtitle}>
                        {partnerName}&apos;s answer unlocks automatically the moment they submit.
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.formWrap}>
                  <TextInput
                    style={styles.textarea}
                    multiline
                    numberOfLines={4}
                    placeholder="Write your honest answer... (hidden until both answer)"
                    placeholderTextColor={knotTheme.textMuted}
                    value={answerDraft}
                    onChangeText={setAnswerDraft}
                  />
                  {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
                  <Pressable
                    style={[
                      styles.primaryButton,
                      submitAnswer.isPending && styles.disabledButton,
                    ]}
                    disabled={submitAnswer.isPending}
                    onPress={handleSubmit}>
                    <Text style={styles.primaryButtonText}>
                      {submitAnswer.isPending ? 'Submitting...' : 'Submit & lock in'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: knotTheme.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  bondCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  bondHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bondMeta: {
    flex: 1,
    gap: 2,
  },
  bondTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  bondSubtitle: {
    fontSize: 12,
    color: knotTheme.textSecondary,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  sceneWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: {
    ...knotTabularNumbers,
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.coralInk,
  },
  pressedCard: {
    opacity: 0.94,
    transform: [{ scale: 0.985 }],
  },
  guidanceText: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 12,
    padding: 12,
  },
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  categoryPill: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.plum,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    textTransform: 'capitalize',
    overflow: 'hidden',
  },
  questionPrompt: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '600',
    color: knotTheme.textPrimary,
  },
  formWrap: {
    gap: 10,
  },
  textarea: {
    minHeight: 96,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surfaceMuted,
  },
  primaryButton: {
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 15,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
  answersWrap: {
    gap: 10,
  },
  answerBox: {
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 6,
  },
  partnerAnswerBox: {
    backgroundColor: knotTheme.coralTint,
    borderColor: knotTheme.borderStrong,
  },
  answerAuthor: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.plum,
  },
  answerBody: {
    fontSize: 15,
    lineHeight: 22,
    color: knotTheme.textPrimary,
  },
  reactionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  reactionChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: knotTheme.surface,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  reactionChipSelected: {
    borderColor: knotTheme.coral,
    backgroundColor: knotTheme.surfaceMuted,
  },
  reactionText: {
    fontSize: 16,
  },
  lockedBox: {
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: knotTheme.borderStrong,
    gap: 4,
  },
  lockedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  lockedSubtitle: {
    fontSize: 13,
    color: knotTheme.textSecondary,
  },
  errorText: {
    fontSize: 13,
    color: knotTheme.danger,
  },
});
