import { useAuth } from '@clerk/expo';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabHeader } from '@/components/AppTabHeader';
import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import { KnotEmptyState, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import { knotHitSlop, knotRadius, knotShadow, knotTheme } from '@/lib/theme';
import { useDailyConnection } from '../api/useDailyConnection';

const PET_ACTIONS: {
  id: 'feed' | 'cuddle' | 'play' | 'sleep' | 'bathe';
  label: string;
  icon: KnotIconName;
}[] = [
  { id: 'feed', label: 'Feed', icon: 'heart' },
  { id: 'cuddle', label: 'Cuddle', icon: 'smile' },
  { id: 'play', label: 'Play', icon: 'play' },
  { id: 'sleep', label: 'Rest', icon: 'moon' },
  { id: 'bathe', label: 'Bathe', icon: 'droplets' },
];

const CATEGORIES = ['all', 'deep', 'fun', 'dream', 'intimacy', 'conflict', 'ldr'] as const;

/**
 * Connect tab: Pet direct care actions + Daily Question history feed with category filters.
 */
export function ConnectScreen() {
  const { userId } = useAuth();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const { todayQuery, historyQuery, interactPet } = useDailyConnection(coupleId);
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedDqId, setExpandedDqId] = useState<string | null>(null);
  const [petFeedback, setPetFeedback] = useState<string | null>(null);

  if (!coupleId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
        <AppTabHeader title="Connect" subtitle="Pair first" />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <PartnerLinkingCard />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const bundle = todayQuery.data;
  const petName = bundle?.bondWorld?.pet_name ?? 'Mochi';
  const myActionsToday = new Set(
    (bundle?.todayInteractions ?? [])
      .filter((row) => row.user_id === userId)
      .map((row) => row.action),
  );
  const partnerActionsCount = (bundle?.todayInteractions ?? []).filter(
    (row) => row.user_id !== userId,
  ).length;

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const historyItems = (historyQuery.data ?? []).filter(
    (item) =>
      (selectedCategory === 'all' || item.question.category === selectedCategory) &&
      (!trimmedSearch ||
        item.question.text.toLowerCase().includes(trimmedSearch) ||
        item.answers.some((a) => a.answer.toLowerCase().includes(trimmedSearch))),
  );

  const handlePetAction = async (action: 'feed' | 'cuddle' | 'play' | 'sleep' | 'bathe') => {
    setPetFeedback(null);
    try {
      await interactPet.mutateAsync(action);
      setPetFeedback(`${petName} is happy now.`);
    } catch (err) {
      setPetFeedback(formatSupabaseError(err, 'Could not log pet care.'));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
      <AppTabHeader title="Connect" subtitle={`${petName} & Q&A`} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Care for {petName}</Text>
          <Text style={styles.mutedText}>
            Each action counts once per day per partner ({partnerName} did {partnerActionsCount}{' '}
            today).
          </Text>

          <View style={styles.actionsWrap}>
            {PET_ACTIONS.map((item) => {
              const done = myActionsToday.has(item.id);
              return (
                <Pressable
                  key={item.id}
                  hitSlop={knotHitSlop}
                  accessibilityRole="button"
                  accessibilityState={{ selected: done, disabled: done || interactPet.isPending }}
                  style={({ pressed }) => [
                    styles.petChip,
                    done && styles.petChipDone,
                    pressed && !done && { transform: [{ scale: 0.97 }] },
                  ]}
                  disabled={done || interactPet.isPending}
                  onPress={() => void handlePetAction(item.id)}>
                  <KnotIcon
                    name={item.icon}
                    size={15}
                    color={done ? knotTheme.coralInk : knotTheme.plumDeep}
                    filled={done}
                  />
                  <Text style={[styles.petChipText, done && styles.petChipDoneText]}>
                    {item.label}
                  </Text>
                  {done ? <KnotIcon name="check" size={14} color={knotTheme.coralInk} /> : null}
                </Pressable>
              );
            })}
          </View>

          {petFeedback ? <KnotFeedbackBanner tone="success" message={petFeedback} /> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Question history</Text>

          <View style={styles.searchWrap}>
            <KnotIcon name="search" size={16} color={knotTheme.textMuted} />
            <TextInput
              style={styles.searchInput}
              accessibilityLabel="Search past questions or answers"
              placeholder="Search past questions or answers..."
              placeholderTextColor={knotTheme.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 ? (
              <Pressable
                hitSlop={knotHitSlop}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setSearchQuery('')}>
                <Text style={styles.clearSearchText}>Clear</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <Pressable
                  key={category}
                  hitSlop={knotHitSlop}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.filterChip,
                    active && styles.filterChipActive,
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={() => setSelectedCategory(category)}>
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {category}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {historyQuery.isLoading ? (
            <KnotSkeletonCard lines={3} />
          ) : historyItems.length === 0 ? (
            <KnotEmptyState
              icon="message"
              title="No matching questions yet"
              description={
                trimmedSearch || selectedCategory !== 'all'
                  ? 'Try clearing your search or choosing another category.'
                  : 'Answered daily questions will build your shared archive here.'
              }
              actionLabel={trimmedSearch || selectedCategory !== 'all' ? 'Reset filters' : undefined}
              onAction={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
            />
          ) : (
            historyItems.map((entry) => {
              const isExpanded = expandedDqId === entry.dailyQuestion.id || Boolean(trimmedSearch);
              return (
                <Pressable
                  key={entry.dailyQuestion.id}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  style={({ pressed }) => [styles.historyCard, pressed && { opacity: 0.88 }]}
                  onPress={() =>
                    setExpandedDqId((prev) =>
                      prev === entry.dailyQuestion.id ? null : entry.dailyQuestion.id,
                    )
                  }>
                  <View style={styles.historyHeaderRow}>
                    <Text style={styles.historyMeta}>
                      {entry.dailyQuestion.question_date} · {entry.question.category} ·{' '}
                      {entry.answers.length}/2 answered
                    </Text>
                    <KnotIcon name="chevron-right" size={14} color={knotTheme.textMuted} />
                  </View>
                  <Text style={styles.historyPrompt}>{entry.question.text}</Text>
                  {isExpanded ? (
                    entry.answers.length === 0 ? (
                      <Text style={styles.mutedText}>Unanswered</Text>
                    ) : (
                      <View style={styles.historyAnswersList}>
                        {entry.answers.map((ans) => (
                          <View key={ans.id} style={styles.historyAnswerBubble}>
                            <Text style={styles.historyAnswerAuthor}>
                              {ans.user_id === userId ? 'You' : partnerName}
                            </Text>
                            <Text style={styles.historyAnswer}>{ans.answer}</Text>
                          </View>
                        ))}
                      </View>
                    )
                  ) : null}
                </Pressable>
              );
            })
          )}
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
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
    ...knotShadow.card,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
  },
  actionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  petChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: knotRadius.pill,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surfaceMuted,
  },
  petChipDone: {
    backgroundColor: knotTheme.coralTint,
    borderColor: knotTheme.coralInk,
  },
  petChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  petChipDoneText: {
    color: knotTheme.coralInk,
  },
  filterRow: {
    gap: 8,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: knotTheme.surfaceMuted,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: knotTheme.textPrimary,
    paddingVertical: 10,
  },
  clearSearchText: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.plum,
  },
  filterChip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: knotRadius.pill,
    borderWidth: 1,
    borderColor: knotTheme.border,
    backgroundColor: knotTheme.surfaceMuted,
  },
  filterChipActive: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.textSecondary,
    textTransform: 'capitalize',
  },
  filterTextActive: {
    color: knotTheme.surface,
  },
  historyCard: {
    borderWidth: 1,
    borderColor: knotTheme.border,
    borderRadius: 14,
    padding: 14,
    gap: 6,
    backgroundColor: knotTheme.surfaceMuted,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.plum,
    textTransform: 'capitalize',
  },
  historyPrompt: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: knotTheme.textPrimary,
  },
  historyAnswersList: {
    gap: 6,
    marginTop: 4,
  },
  historyAnswerBubble: {
    backgroundColor: knotTheme.surface,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 2,
  },
  historyAnswerAuthor: {
    fontSize: 11,
    fontWeight: '700',
    color: knotTheme.plum,
  },
  historyAnswer: {
    fontSize: 13,
    color: knotTheme.textPrimary,
    lineHeight: 19,
  },
});
