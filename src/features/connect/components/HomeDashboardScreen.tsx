import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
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
import { KnotButton, KnotFeedbackBanner } from '@/components/KnotPrimitives';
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
import { knotHitSlop, knotRadius, knotShadow, knotTabularNumbers, knotTheme } from '@/lib/theme';
import { useDailyConnection } from '../api/useDailyConnection';

const REACTIONS: { id: string; icon: KnotIconName; label: string }[] = [
  { id: 'heart', icon: 'heart', label: 'Love' },
  { id: 'smile', icon: 'smile', label: 'Soft' },
  { id: 'laugh', icon: 'laugh', label: 'Laugh' },
  { id: 'sparkles', icon: 'sparkles', label: 'Spark' },
];

const QUICK_RITUALS: { id: string; label: string; icon: KnotIconName; href: Href; tint: string }[] = [
  { id: 'note', label: 'Love Note', icon: 'heart', href: '/modules/spark', tint: '#FFE4E8' },
  { id: 'journal', label: 'Journal', icon: 'book', href: '/(tabs)/journal', tint: '#F5E6EE' },
  { id: 'date', label: 'Date Plan', icon: 'calendar', href: '/(tabs)/calendar', tint: '#FCE7F3' },
  { id: 'expense', label: 'Expense', icon: 'wallet', href: '/modules/finance', tint: '#FDF2F8' },
];

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Home tab: Warm greeting, Living Bond World hero, quick rituals, cycle card, and Daily Question locked reveal.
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
        <View style={styles.scrollContent}>
          <KnotSkeletonCard lines={4} height={180} />
          <KnotSkeletonCard lines={3} />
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

  const statusPillText =
    myAnswer && partnerAnswer
      ? 'Unlocked'
      : myAnswer
        ? `Waiting on ${partnerName}`
        : 'Your turn';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
      <AppTabHeader title="Knot" subtitle={`${getTimeGreeting()} · With ${partnerName}`} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open Bond World. ${guidance.moodLabel}. ${guidance.houseLabel}.`}
          style={({ pressed }) => [
            styles.bondCard,
            knotShadow.hero,
            pressed && styles.pressedCard,
          ]}
          onPress={() => router.push('/modules/bond')}>
          <View style={styles.bondHeader}>
            <View style={styles.bondMeta}>
              <Text style={styles.bondEyebrow}>{treeLabel}</Text>
              <Text style={styles.bondTitle}>{guidance.moodLabel}</Text>
              <Text style={styles.bondSubtitle}>{guidance.houseLabel}</Text>
            </View>
            <View style={styles.streakPill}>
              <KnotIcon name="flame" size={14} color={knotTheme.coralInk} filled />
              <Text style={styles.streakText}>{streakCount}d</Text>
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
              height={150}
            />
          </View>

          <View style={styles.guidanceBox}>
            <Text style={styles.guidanceText}>{guidance.suggestion}</Text>
            <View style={styles.enterWorldRow}>
              <Text style={styles.enterWorldText}>Enter Bond World</Text>
              <KnotIcon name="chevron-right" size={15} color={knotTheme.plum} />
            </View>
          </View>
        </Pressable>

        <View style={styles.ritualsRow}>
          {QUICK_RITUALS.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.label}`}
              style={({ pressed }) => [
                styles.ritualPill,
                knotShadow.card,
                pressed && styles.pressedCard,
              ]}
              onPress={() => router.push(item.href)}>
              <View style={[styles.ritualIconBox, { backgroundColor: item.tint }]}>
                <KnotIcon name={item.icon} size={17} color={knotTheme.plumDeep} />
              </View>
              <Text style={styles.ritualLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {partnerCycleQuery.data ? (
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.card, knotShadow.card, pressed && styles.pressedCard]}
            onPress={() => router.push('/modules/cycle')}>
            <View style={styles.questionHeader}>
              <Text style={styles.sectionTitle}>{partnerName}&apos;s cycle rhythm</Text>
              <Text style={styles.categoryPill}>{partnerCycleQuery.data.phase}</Text>
            </View>
            <Text style={styles.lockedSubtitle}>{partnerCycleQuery.data.partnerSupportTip}</Text>
          </Pressable>
        ) : null}

        <View style={[styles.card, knotShadow.card]}>
          <View style={styles.questionHeader}>
            <View style={styles.titleWithIcon}>
              <KnotIcon name="sparkles" size={16} color={knotTheme.coralInk} />
              <Text style={styles.sectionTitle}>Today&apos;s question</Text>
            </View>
            <View style={styles.badgeGroup}>
              {bundle?.question ? (
                <Text style={styles.categoryPill}>
                  {bundle.question.category}
                </Text>
              ) : null}
              <Text style={styles.statusPill}>{statusPillText}</Text>
            </View>
          </View>

          {todayQuery.isLoading ? (
            <KnotSkeletonCard lines={3} />
          ) : todayQuery.error ? (
            <KnotFeedbackBanner
              tone="error"
              message={formatSupabaseError(todayQuery.error, 'Could not load today’s question.')}
            />
          ) : bundle?.question ? (
            <>
              <View style={styles.promptWrap}>
                <Text style={styles.questionPrompt}>{bundle.question.text}</Text>
              </View>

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
                              accessibilityLabel={`React with ${item.label}`}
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
                                size={15}
                                color={selected ? knotTheme.coralInk : knotTheme.plum}
                                filled={selected}
                              />
                              <Text
                                style={[
                                  styles.reactionLabel,
                                  selected && styles.reactionLabelSelected,
                                ]}>
                                {item.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </Animated.View>
                  ) : (
                    <View style={styles.lockedBox}>
                      <View style={styles.lockedTitleRow}>
                        <KnotIcon name="lock" size={15} color={knotTheme.plumDeep} />
                        <Text style={styles.lockedTitle}>Partner answer locked</Text>
                      </View>
                      <Text style={styles.lockedSubtitle}>
                        {partnerName}&apos;s answer unlocks automatically the moment they submit.
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.formWrap}>
                  <Text style={styles.inputLabel}>Your honest answer</Text>
                  <TextInput
                    style={styles.textarea}
                    multiline
                    numberOfLines={4}
                    accessibilityLabel="Your answer to today's question"
                    placeholder="Write your thoughts... (hidden until both answer)"
                    placeholderTextColor={knotTheme.textMuted}
                    value={answerDraft}
                    onChangeText={(val) => {
                      setAnswerDraft(val);
                      if (formError) setFormError(null);
                    }}
                  />
                  {formError ? <KnotFeedbackBanner tone="error" message={formError} /> : null}
                  <KnotButton
                    label={submitAnswer.isPending ? 'Submitting...' : 'Submit & lock in'}
                    icon="lock"
                    variant="primary"
                    loading={submitAnswer.isPending}
                    onPress={handleSubmit}
                  />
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
  scrollContent: {
    padding: 20,
    paddingBottom: 28,
    gap: 16,
  },
  bondCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xxl,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  bondHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  bondMeta: {
    flex: 1,
    gap: 2,
  },
  bondEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: knotTheme.coralInk,
  },
  bondTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  bondSubtitle: {
    fontSize: 13,
    color: knotTheme.textSecondary,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: knotRadius.pill,
    borderWidth: 1,
    borderColor: knotTheme.coralSoftBorder,
  },
  sceneWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    overflow: 'hidden',
  },
  streakText: {
    ...knotTabularNumbers,
    fontSize: 13,
    fontWeight: '800',
    color: knotTheme.coralInk,
  },
  pressedCard: {
    opacity: 0.94,
    transform: [{ scale: 0.985 }],
  },
  guidanceBox: {
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 6,
  },
  guidanceText: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
  },
  enterWorldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  enterWorldText: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.plum,
  },
  ritualsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ritualPill: {
    flex: 1,
    minHeight: 74,
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: knotTheme.border,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  ritualIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ritualLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: knotTheme.plumDeep,
    textAlign: 'center',
  },
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  categoryPill: {
    fontSize: 11,
    fontWeight: '700',
    color: knotTheme.plum,
    backgroundColor: knotTheme.plumTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: knotRadius.pill,
    textTransform: 'capitalize',
    overflow: 'hidden',
  },
  statusPill: {
    fontSize: 11,
    fontWeight: '700',
    color: knotTheme.coralInk,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: knotRadius.pill,
    overflow: 'hidden',
  },
  promptWrap: {
    borderLeftWidth: 3,
    borderLeftColor: knotTheme.coral,
    paddingLeft: 12,
    paddingVertical: 2,
  },
  questionPrompt: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
    color: knotTheme.textPrimary,
  },
  formWrap: {
    gap: 10,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  textarea: {
    minHeight: 100,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surfaceMuted,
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
    borderColor: knotTheme.coralSoftBorder,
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
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  reactionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: knotRadius.pill,
    backgroundColor: knotTheme.surface,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  reactionChipSelected: {
    borderColor: knotTheme.coral,
    backgroundColor: knotTheme.surfaceWarm,
  },
  reactionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.plum,
  },
  reactionLabelSelected: {
    color: knotTheme.coralInk,
    fontWeight: '700',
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
  lockedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lockedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  lockedSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
  },
});
