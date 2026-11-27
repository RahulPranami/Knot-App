import { useClerk } from '@clerk/expo';
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabHeader } from '@/components/AppTabHeader';
import { KnotIcon } from '@/components/KnotIcon';
import { useDailyConnection } from '@/features/connect/api/useDailyConnection';
import { useCoupleConnection } from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import { evaluateBondGuidance, type PetMood } from '@/lib/bondEngine';
import { isNativeAndroidWidgetAvailable, syncAndroidWidget } from '@/lib/knotWidget';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTabularNumbers, knotTheme } from '@/lib/theme';

const MODULE_LINKS: { id: string; title: string; subtitle: string; href: Href }[] = [
  {
    id: 'bond',
    title: 'Bond World & Pet',
    subtitle: 'Interactive house/tree scene, 8-signal score & pet onboarding',
    href: '/modules/bond',
  },
  {
    id: 'finance',
    title: 'Shared Finance',
    subtitle: 'Expenses, split balance & 9 seeded categories',
    href: '/modules/finance',
  },
  {
    id: 'conflict',
    title: 'Conflict Repair',
    subtitle: 'Cooldown timer, 3-step prompts & pattern tracking',
    href: '/modules/conflict',
  },
  {
    id: 'spark',
    title: 'Spark & Romance',
    subtitle: 'Love notes, challenges & matched wish list',
    href: '/modules/spark',
  },
  {
    id: 'ldr',
    title: 'LDR Toolkit',
    subtitle: 'Meetup countdown & dual-timezone call window',
    href: '/modules/ldr',
  },
  {
    id: 'cycle',
    title: 'Cycle Tracker',
    subtitle: 'Predictions, logs & opt-in partner sharing',
    href: '/modules/cycle',
  },
  {
    id: 'health',
    title: 'Health & Permissions',
    subtitle: '17-section permissions, vitals & emergency card',
    href: '/modules/health',
  },
];

/**
 * More hub tab with all Phase 2/3 modules, Android widget preview/sync, and profile access.
 */
export function MoreHubScreen() {
  const { signOut } = useClerk();
  const router = useRouter();
  const supabase = useSupabaseClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';
  const { todayQuery } = useDailyConnection(coupleId);

  const [widgetNotice, setWidgetNotice] = useState<string | null>(null);

  const widgetExtrasQuery = useQuery({
    queryKey: ['more-widget-extras', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      if (!coupleId) return { meetupDays: null, nextEvent: null, latestNote: null };
      const today = new Date().toISOString().slice(0, 10);
      const [{ data: ldr }, { data: nextEvents }, { data: notes }] = await Promise.all([
        supabase.from('ldr_config').select('next_meetup_at').eq('couple_id', coupleId).maybeSingle(),
        supabase
          .from('events')
          .select('title, event_date')
          .eq('couple_id', coupleId)
          .gte('event_date', today)
          .order('event_date', { ascending: true })
          .limit(1),
        supabase
          .from('love_notes')
          .select('message, from_user')
          .eq('couple_id', coupleId)
          .order('created_at', { ascending: false })
          .limit(1),
      ]);
      const meetupMs = ldr?.next_meetup_at ? new Date(ldr.next_meetup_at).getTime() : null;
      const meetupDays = meetupMs ? Math.max(0, Math.ceil((meetupMs - Date.now()) / 86_400_000)) : null;
      return {
        meetupDays,
        nextEvent: nextEvents?.[0] ?? null,
        latestNote: notes?.[0] ?? null,
      };
    },
  });

  const bundle = todayQuery.data;
  const petName = bundle?.bondWorld?.pet_name ?? 'Mochi';
  const bondScore = bundle?.bondWorld?.bond_score ?? 72;
  const treeStage = bundle?.bondWorld?.tree_stage ?? 'sprout';
  const treeLabel = `${treeStage.charAt(0).toUpperCase()}${treeStage.slice(1)} tree`;
  const petMood = (bundle?.bondWorld?.pet_mood ?? 'content') as PetMood;
  const inConflict = bundle?.bondWorld?.in_conflict ?? false;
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

  const meetupDays = widgetExtrasQuery.data?.meetupDays ?? null;
  const nextEvent = widgetExtrasQuery.data?.nextEvent;
  const meetupHeadline =
    meetupDays !== null
      ? `${meetupDays}d until meetup`
      : nextEvent
        ? `Next: ${nextEvent.title}`
        : 'Plan next meetup';
  const meetupSubline = nextEvent
    ? `${nextEvent.title} · ${nextEvent.event_date}`
    : 'Open Calendar or LDR toolkit';
  const latestNote = widgetExtrasQuery.data?.latestNote;

  const widgetSnapshot = {
    title: coupleId ? `Knot · ${partnerName}` : 'Knot',
    mood: guidance.moodLabel,
    streak: String(streakCount),
    prompt: bundle?.question?.text ?? 'Open Knot to answer today’s question together.',
    petName,
    treeLabel,
    houseLabel: guidance.houseLabel,
    meetupHeadline,
    meetupSubline,
    noteSender: latestNote ? `Note · ${partnerName}` : 'Spark Love Note',
    noteText: latestNote?.message ?? 'Send your partner a quick note today.',
  };

  const handleSyncWidget = () => {
    const synced = syncAndroidWidget(widgetSnapshot);
    setWidgetNotice(
      synced
        ? 'All 4 Android Home Screen widgets synced cleanly.'
        : 'Preview updated (rebuild Android APK for home-screen pinning).',
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
      <AppTabHeader title="More" subtitle="Space & modules" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PartnerLinkingCard />

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Knot features</Text>
          {MODULE_LINKS.map((item, idx) => (
            <Fragment key={item.id}>
              {idx > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.72 }]}
                onPress={() => router.push(item.href)}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.mutedText}>{item.subtitle}</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </Fragment>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>4 Android Home Screen Widgets</Text>
          <Text style={styles.mutedText}>
            Native status:{' '}
            {isNativeAndroidWidgetAvailable()
              ? 'Active — long-press Home Screen -> Widgets -> Knot (Daily, Pet, Meetup, Note)'
              : 'Requires native APK rebuild to pin to home screen'}
          </Text>

          <View style={styles.widgetPreview}>
            <View style={styles.widgetHeader}>
              <Text style={styles.widgetTitle}>{widgetSnapshot.title}</Text>
              <View style={styles.widgetStreakPill}>
                <KnotIcon name="flame" size={13} color={knotTheme.coralInk} filled />
                <Text style={styles.widgetStreak}>{widgetSnapshot.streak}</Text>
              </View>
            </View>
            <Text style={styles.widgetMood}>{widgetSnapshot.mood}</Text>
            <Text style={styles.widgetPrompt} numberOfLines={2}>
              {widgetSnapshot.prompt}
            </Text>
          </View>

          <View style={styles.widgetGrid}>
            <View style={[styles.widgetPreview, styles.widgetHalf]}>
              <View style={styles.widgetHeader}>
                <Text style={styles.widgetTitle}>{widgetSnapshot.petName}</Text>
                <Text style={styles.widgetStreak}>{widgetSnapshot.treeLabel}</Text>
              </View>
              <Text style={styles.widgetPrompt} numberOfLines={2}>
                {widgetSnapshot.houseLabel}
              </Text>
            </View>

            <View style={[styles.widgetPreview, styles.widgetHalf]}>
              <View style={styles.widgetHeader}>
                <KnotIcon name="calendar" size={14} color={knotTheme.plum} />
                <Text style={[styles.widgetMood, { flex: 1 }]} numberOfLines={1}>
                  {widgetSnapshot.meetupHeadline}
                </Text>
              </View>
              <Text style={styles.widgetPrompt} numberOfLines={1}>
                {widgetSnapshot.meetupSubline}
              </Text>
            </View>
          </View>

          <View style={styles.widgetPreview}>
            <View style={styles.widgetHeader}>
              <KnotIcon name="heart" size={14} color={knotTheme.coral} filled />
              <Text style={[styles.widgetMood, { flex: 1 }]}>{widgetSnapshot.noteSender}</Text>
            </View>
            <Text style={styles.widgetPrompt} numberOfLines={2}>
              {widgetSnapshot.noteText}
            </Text>
          </View>

          <Pressable style={styles.secondaryButton} onPress={handleSyncWidget}>
            <Text style={styles.secondaryButtonText}>Sync all 4 Android widgets now</Text>
          </Pressable>
          {widgetNotice ? <Text style={styles.noticeText}>{widgetNotice}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account &amp; security</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/profile/hub')}>
            <Text style={styles.primaryButtonText}>Open Profile &amp; security</Text>
          </Pressable>
        </View>

        <Pressable style={styles.dangerButton} onPress={() => void signOut()}>
          <Text style={styles.dangerButtonText}>Sign out</Text>
        </Pressable>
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
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  mutedText: {
    fontSize: 12,
    lineHeight: 18,
    color: knotTheme.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: knotTheme.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 10,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.textPrimary,
  },
  chevron: {
    fontSize: 22,
    color: knotTheme.textMuted,
  },
  widgetPreview: {
    backgroundColor: knotTheme.background,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    gap: 6,
  },
  widgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  widgetGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  widgetHalf: {
    flex: 1,
  },
  widgetTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  widgetStreakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  widgetStreak: {
    ...knotTabularNumbers,
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.coralInk,
  },
  widgetMood: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.plum,
  },
  widgetPrompt: {
    fontSize: 12,
    color: knotTheme.textSecondary,
  },
  noticeText: {
    fontSize: 12,
    color: knotTheme.success,
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surfaceMuted,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: knotTheme.plumDeep,
    fontSize: 14,
    fontWeight: '600',
  },
  dangerButton: {
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
    backgroundColor: knotTheme.dangerBg,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  dangerButtonText: {
    color: knotTheme.danger,
    fontSize: 15,
    fontWeight: '600',
  },
});
