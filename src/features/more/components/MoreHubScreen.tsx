import { useClerk } from '@clerk/expo';
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabHeader } from '@/components/AppTabHeader';
import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import { KnotButton, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { useDailyConnection } from '@/features/connect/api/useDailyConnection';
import { useCoupleConnection } from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import { evaluateBondGuidance, type PetMood } from '@/lib/bondEngine';
import { isNativeAndroidWidgetAvailable, syncAndroidWidget } from '@/lib/knotWidget';
import { useSupabaseClient } from '@/lib/supabase';
import { knotRadius, knotShadow, knotTabularNumbers, knotTheme } from '@/lib/theme';

interface ModuleLinkItem {
  id: string;
  title: string;
  subtitle: string;
  href: Href;
  icon: KnotIconName;
  tint: string;
}

const CONNECTION_MODULES: ModuleLinkItem[] = [
  {
    id: 'bond',
    title: 'Bond World & Pet',
    subtitle: 'Interactive house, tree, 8-signal score & pet care',
    href: '/modules/bond',
    icon: 'home',
    tint: '#FFE4E8',
  },
  {
    id: 'spark',
    title: 'Spark & Romance',
    subtitle: 'Love notes, challenges & matched wish list',
    href: '/modules/spark',
    icon: 'heart',
    tint: '#FCE7F3',
  },
  {
    id: 'conflict',
    title: 'Conflict Repair',
    subtitle: 'Cooldown timer, 3-step prompts & calm resolution',
    href: '/modules/conflict',
    icon: 'shield',
    tint: '#F5E6EE',
  },
];

const LIFE_MODULES: ModuleLinkItem[] = [
  {
    id: 'finance',
    title: 'Shared Finance',
    subtitle: 'Expenses, split balance, budgets & savings goals',
    href: '/modules/finance',
    icon: 'wallet',
    tint: '#FDF2F8',
  },
  {
    id: 'ldr',
    title: 'LDR Toolkit',
    subtitle: 'Meetup countdown & dual-timezone call window',
    href: '/modules/ldr',
    icon: 'plane',
    tint: '#F3E8FF',
  },
  {
    id: 'cycle',
    title: 'Cycle Tracker',
    subtitle: 'Predictions, logs & opt-in partner sharing',
    href: '/modules/cycle',
    icon: 'moon',
    tint: '#FFE4E8',
  },
  {
    id: 'health',
    title: 'Health & Permissions',
    subtitle: '17-section vault, vitals & emergency QR card',
    href: '/modules/health',
    icon: 'activity',
    tint: '#ECFDF5',
  },
];

/**
 * More hub tab with grouped Phase 2/3 modules, Android widget preview/sync, and account controls.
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

  const renderModuleGroup = (label: string, items: ModuleLinkItem[]) => (
    <View style={styles.groupWrap}>
      <Text style={styles.groupLabel}>{label}</Text>
      <View style={[styles.card, knotShadow.card]}>
        {items.map((item, idx) => (
          <Fragment key={item.id}>
            {idx > 0 ? <View style={styles.divider} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.title}. ${item.subtitle}`}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => router.push(item.href)}>
              <View style={[styles.moduleIconBadge, { backgroundColor: item.tint }]}>
                <KnotIcon name={item.icon} size={18} color={knotTheme.plumDeep} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.mutedText}>{item.subtitle}</Text>
              </View>
              <KnotIcon name="chevron-right" size={16} color={knotTheme.textMuted} />
            </Pressable>
          </Fragment>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
      <AppTabHeader title="More" subtitle="Space & modules" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PartnerLinkingCard />

        {renderModuleGroup('Connection & rituals', CONNECTION_MODULES)}
        {renderModuleGroup('Shared life & wellness', LIFE_MODULES)}

        <View style={styles.groupWrap}>
          <Text style={styles.groupLabel}>Home screen widgets</Text>
          <View style={[styles.card, knotShadow.card]}>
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

            <KnotButton
              label="Sync all 4 Android widgets now"
              icon="refresh"
              variant="secondary"
              onPress={handleSyncWidget}
            />
            {widgetNotice ? <KnotFeedbackBanner tone="success" message={widgetNotice} /> : null}
          </View>
        </View>

        <View style={[styles.card, knotShadow.card]}>
          <Text style={styles.sectionTitle}>Account &amp; security</Text>
          <KnotButton
            label="Open Profile & security"
            icon="shield"
            variant="primary"
            onPress={() => router.push('/profile/hub')}
          />
        </View>

        <KnotButton
          label="Sign out"
          variant="danger"
          onPress={() => void signOut()}
        />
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
  groupWrap: {
    gap: 8,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: knotTheme.textSecondary,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: knotRadius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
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
    minHeight: 56,
    paddingVertical: 8,
    gap: 12,
    borderRadius: 12,
  },
  rowPressed: {
    opacity: 0.78,
  },
  moduleIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: knotTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.textPrimary,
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
});
