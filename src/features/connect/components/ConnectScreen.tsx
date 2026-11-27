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
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import { knotHitSlop, knotTheme } from '@/lib/theme';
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

          {petFeedback ? <Text style={styles.feedbackText}>{petFeedback}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Question history</Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Search past questions or answers..."
            placeholderTextColor={knotTheme.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <Pressable
                  key={category}
                  style={[styles.filterChip, active && styles.filterChipActive]}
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
            <Text style={styles.mutedText}>No questions in this category yet.</Text>
          ) : (
            historyItems.map((entry) => {
              const isExpanded = expandedDqId === entry.dailyQuestion.id || Boolean(trimmedSearch);
              return (
                <Pressable
                  key={entry.dailyQuestion.id}
                  accessibilityRole="button"
                  style={styles.historyCard}
                  onPress={() =>
                    setExpandedDqId((prev) =>
                      prev === entry.dailyQuestion.id ? null : entry.dailyQuestion.id,
                    )
                  }>
                  <Text style={styles.historyMeta}>
                    {entry.dailyQuestion.question_date} · {entry.question.category} ·{' '}
                    {entry.answers.length}/2 answered
                  </Text>
                  <Text style={styles.historyPrompt}>{entry.question.text}</Text>
                  {isExpanded ? (
                    entry.answers.length === 0 ? (
                      <Text style={styles.mutedText}>Unanswered</Text>
                    ) : (
                      entry.answers.map((ans) => (
                        <Text key={ans.id} style={styles.historyAnswer}>
                          {ans.user_id === userId ? 'You' : partnerName}: {ans.answer}
                        </Text>
                      ))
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
    gap: 16,
  },
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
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
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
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
    fontWeight: '600',
    color: knotTheme.plumDeep,
  },
  petChipDoneText: {
    color: knotTheme.coralInk,
  },
  feedbackText: {
    fontSize: 13,
    color: knotTheme.plum,
    fontWeight: '600',
  },
  filterRow: {
    gap: 8,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surfaceMuted,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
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
    fontWeight: '600',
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
    padding: 12,
    gap: 6,
    backgroundColor: knotTheme.surfaceMuted,
  },
  historyMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.textSecondary,
    textTransform: 'capitalize',
  },
  historyPrompt: {
    fontSize: 14,
    fontWeight: '600',
    color: knotTheme.textPrimary,
  },
  historyAnswer: {
    fontSize: 13,
    color: knotTheme.textSecondary,
    lineHeight: 19,
  },
});
