import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Calendar from 'expo-calendar';
import {
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
} from 'expo-notifications';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabHeader } from '@/components/AppTabHeader';
import { KnotBottomSheet } from '@/components/KnotBottomSheet';
import { KnotIcon } from '@/components/KnotIcon';
import { KnotButton, KnotEmptyState, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import { evaluateCycleState } from '@/lib/cycleEngine';
import { useSupabaseClient } from '@/lib/supabase';
import { knotHitSlop, knotTabularNumbers, knotTheme } from '@/lib/theme';
import { type CalendarEventType, useCoupleEvents } from '../api/useCoupleEvents';

const EVENT_TYPES: { id: CalendarEventType; label: string }[] = [
  { id: 'event', label: 'Event' },
  { id: 'date_night', label: 'Date night' },
  { id: 'anniversary', label: 'Anniversary' },
  { id: 'reminder', label: 'Reminder' },
];

const REMINDER_OFFSETS = [
  { id: 'none', label: 'No reminder', minutes: 0 },
  { id: '15m', label: '15m before', minutes: 15 },
  { id: '1h', label: '1h before', minutes: 60 },
  { id: '1d', label: '1 day before', minutes: 1440 },
] as const;

const IDEA_MOODS = ['all', 'cozy', 'adventurous', 'creative', 'romantic', 'foodie'] as const;
const IDEA_BUDGETS = ['all', 'free', 'low', 'medium', 'high'] as const;

/**
 * Shared Calendar & Date Night Planner with Event Edit, Notification Reminders, and Cycle Overlay (KNOT-021..024, KNOT-056).
 */
export function CalendarScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerId = coupleState?.partner?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const { listQuery, createEvent, updateEvent, deleteEvent } = useCoupleEvents(coupleId);

  const [viewMode, setViewMode] = useState<'events' | 'ideas'>('events');
  const [filterType, setFilterType] = useState<'all' | CalendarEventType>('all');
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [calendarFeedback, setCalendarFeedback] = useState<string | null>(null);
  const [moodFilter, setMoodFilter] = useState<(typeof IDEA_MOODS)[number]>('all');
  const [budgetFilter, setBudgetFilter] = useState<(typeof IDEA_BUDGETS)[number]>('all');
  const [ldrOnly, setLdrOnly] = useState(false);
  const [surpriseIndex, setSurpriseIndex] = useState(0);
  const [reflectionDraft, setReflectionDraft] = useState('');

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('19:30');
  const [allDay, setAllDay] = useState(false);
  const [eventType, setEventType] = useState<CalendarEventType>('date_night');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [reminderId, setReminderId] = useState<(typeof REMINDER_OFFSETS)[number]['id']>('1h');
  const [formError, setFormError] = useState<string | null>(null);

  const cycleCalendarQuery = useQuery({
    queryKey: ['calendar-cycle-overlay', userId, partnerId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return { periodDates: new Set<string>(), ovulationDate: null as string | null };
      const targetUserId = partnerId ?? userId;
      const [{ data: ownSettings }, { data: ownLogs }, { data: partnerSettings }, { data: partnerLogs }] =
        await Promise.all([
          supabase.from('cycle_settings').select('*').eq('user_id', userId).maybeSingle(),
          supabase
            .from('cycle_logs')
            .select('log_date, is_period')
            .eq('user_id', userId)
            .eq('is_period', true),
          supabase.from('cycle_settings').select('*').eq('user_id', targetUserId).maybeSingle(),
          supabase
            .from('cycle_logs')
            .select('log_date, is_period')
            .eq('user_id', targetUserId)
            .eq('is_period', true),
        ]);

      const periodDates = new Set<string>();
      for (const row of ownLogs ?? []) periodDates.add(row.log_date);
      if (partnerId && partnerSettings?.share_phase) {
        for (const row of partnerLogs ?? []) periodDates.add(row.log_date);
      }

      let ovulationDate: string | null = null;
      if (ownSettings?.share_fertility && ownLogs && ownLogs.length > 0) {
        ovulationDate = evaluateCycleState({
          lastPeriodStart: ownLogs[0].log_date,
          avgCycleLength: ownSettings.avg_cycle_length,
          avgPeriodLength: ownSettings.avg_period_length,
          loggedCyclesCount: ownLogs.length,
        }).ovulationDate;
      } else if (partnerId && partnerSettings?.share_fertility && partnerLogs && partnerLogs.length > 0) {
        ovulationDate = evaluateCycleState({
          lastPeriodStart: partnerLogs[0].log_date,
          avgCycleLength: partnerSettings.avg_cycle_length,
          avgPeriodLength: partnerSettings.avg_period_length,
          loggedCyclesCount: partnerLogs.length,
        }).ovulationDate;
      }

      return { periodDates, ovulationDate };
    },
  });

  const ideasQuery = useQuery({
    queryKey: ['date-ideas', coupleId],
    enabled: Boolean(coupleId && viewMode === 'ideas'),
    queryFn: async () => {
      if (!coupleId) return { ideas: [], completedIds: new Set<string>() };
      const [{ data: ideas, error: iErr }, { data: done, error: dErr }] = await Promise.all([
        supabase.from('date_ideas').select('*').order('title', { ascending: true }),
        supabase.from('completed_dates').select('*').eq('couple_id', coupleId),
      ]);
      if (iErr) throw iErr;
      if (dErr) throw dErr;
      return {
        ideas: ideas ?? [],
        completedIds: new Set((done ?? []).map((row) => row.idea_id)),
      };
    },
  });

  const markIdeaCompleted = useMutation({
    mutationFn: async (ideaId: string) => {
      if (!coupleId) throw new Error('Pair first');
      const { error } = await supabase.from('completed_dates').insert({
        couple_id: coupleId,
        idea_id: ideaId,
        reflection: reflectionDraft.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setReflectionDraft('');
      void queryClient.invalidateQueries({ queryKey: ['date-ideas', coupleId] });
    },
  });

  if (!coupleId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
        <AppTabHeader title="Calendar" subtitle="Pair first" />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <PartnerLinkingCard />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const events = (listQuery.data ?? []).filter(
    (item) =>
      (filterType === 'all' || item.event_type === filterType) &&
      (!selectedDay || item.event_date === selectedDay),
  );

  const firstWeekday = new Date(monthCursor.year, monthCursor.month, 1).getDay();
  const daysInMonth = new Date(monthCursor.year, monthCursor.month + 1, 0).getDate();
  const monthLabel = new Date(monthCursor.year, monthCursor.month, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const monthPrefix = `${monthCursor.year}-${String(monthCursor.month + 1).padStart(2, '0')}`;
  const eventOwnerByDate = new Map<string, { mine: boolean; partner: boolean }>();
  for (const ev of listQuery.data ?? []) {
    if (!ev.event_date.startsWith(monthPrefix)) continue;
    const prev = eventOwnerByDate.get(ev.event_date) ?? { mine: false, partner: false };
    if (ev.created_by === userId) prev.mine = true;
    else prev.partner = true;
    eventOwnerByDate.set(ev.event_date, prev);
  }

  const scheduleReminderIfNeeded = async (eventTitle: string, dateStr: string, timeStr: string) => {
    const offset = REMINDER_OFFSETS.find((o) => o.id === reminderId);
    if (!offset || offset.minutes <= 0) return;

    const perms = await getPermissionsAsync();
    let granted = perms.status === 'granted';
    if (!granted) {
      const next = await requestPermissionsAsync();
      granted = next.status === 'granted';
    }
    if (!granted) return;

    const eventAt = new Date(`${dateStr}T${allDay ? '09:00' : timeStr || '19:00'}:00`);
    const triggerAt = new Date(eventAt.getTime() - offset.minutes * 60_000);
    if (triggerAt.getTime() <= Date.now() + 5000) return;

    await scheduleNotificationAsync({
      content: {
        title: `Upcoming: ${eventTitle}`,
        body: `Starts ${offset.label === '1 day before' ? 'tomorrow' : `in ${offset.label.replace(' before', '')}`}.`,
        data: { url: '/(tabs)/calendar' },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: triggerAt,
      },
    });
  };

  const exportToPhoneCalendar = async (item: {
    title: string;
    event_date: string;
    start_time: string | null;
    all_day: boolean;
    location: string | null;
  }) => {
    setCalendarFeedback(null);
    const perm = await Calendar.requestCalendarPermissions();
    if (!perm.granted) {
      setCalendarFeedback('Calendar permission needed to export events.');
      return;
    }
    const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
    const target =
      calendars.find((c) => (c as { allowsModifications?: boolean }).allowsModifications) ??
      calendars[0];
    if (!target) {
      setCalendarFeedback('No writable calendar found on device.');
      return;
    }
    const startDate = new Date(`${item.event_date}T${item.start_time ?? '19:00'}:00`);
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
    await target.createEvent({
      title: item.title,
      startDate,
      endDate,
      allDay: item.all_day,
      location: item.location ?? undefined,
    });
    setCalendarFeedback(`Exported "${item.title}" to phone calendar.`);
  };

  const openCreateSheet = () => {
    setEditingEventId(null);
    setTitle('');
    setLocation('');
    setDescription('');
    setAllDay(false);
    setStartTime('19:30');
    setEventType('date_night');
    setFormError(null);
    setIsAddOpen(true);
  };

  const openEditSheet = (item: {
    id: string;
    title: string;
    event_date: string;
    event_type: string;
    location: string | null;
    description: string | null;
    start_time: string | null;
    all_day: boolean;
  }) => {
    setEditingEventId(item.id);
    setTitle(item.title);
    setEventDate(item.event_date);
    setEventType((item.event_type as CalendarEventType) || 'event');
    setLocation(item.location ?? '');
    setDescription(item.description ?? '');
    setStartTime(item.start_time ?? '19:30');
    setAllDay(item.all_day);
    setFormError(null);
    setIsAddOpen(true);
  };

  const filteredIdeas = (ideasQuery.data?.ideas ?? []).filter(
    (idea) =>
      (moodFilter === 'all' || idea.mood === moodFilter) &&
      (budgetFilter === 'all' || idea.budget === budgetFilter) &&
      (!ldrOnly || idea.ldr_friendly),
  );
  const surpriseIdea =
    filteredIdeas.length > 0 ? filteredIdeas[surpriseIndex % filteredIdeas.length] : null;

  const handleSave = async () => {
    if (!title.trim()) {
      setFormError('Enter an event title.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate.trim())) {
      setFormError('Use YYYY-MM-DD format for date.');
      return;
    }
    setFormError(null);
    try {
      if (editingEventId) {
        await updateEvent.mutateAsync({
          id: editingEventId,
          title,
          eventDate,
          eventType,
          location,
          startTime,
          allDay,
          description,
        });
        setCalendarFeedback('Event updated.');
      } else {
        await createEvent.mutateAsync({
          title,
          eventDate,
          eventType,
          location,
          startTime,
          allDay,
          description,
        });
        await scheduleReminderIfNeeded(title.trim(), eventDate.trim(), startTime.trim());
        setCalendarFeedback('Event saved to shared calendar.');
      }
      setEditingEventId(null);
      setTitle('');
      setLocation('');
      setDescription('');
      setIsAddOpen(false);
    } catch (err) {
      setFormError(formatSupabaseError(err, 'Unable to save event.'));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
      <AppTabHeader
        title="Calendar"
        subtitle={viewMode === 'events' ? 'Shared plans' : 'Date night ideas'}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.modeSwitchRow}>
          <Pressable
            style={[styles.modeChip, viewMode === 'events' && styles.filterChipActive]}
            onPress={() => setViewMode('events')}>
            <Text style={[styles.filterText, viewMode === 'events' && styles.filterTextActive]}>
              Shared Calendar
            </Text>
          </Pressable>
          <Pressable
            style={[styles.modeChip, viewMode === 'ideas' && styles.filterChipActive]}
            onPress={() => setViewMode('ideas')}>
            <Text style={[styles.filterText, viewMode === 'ideas' && styles.filterTextActive]}>
              Date Ideas ({ideasQuery.data?.ideas.length ?? 24})
            </Text>
          </Pressable>
        </View>

        {viewMode === 'ideas' ? (
          <>
            <View style={styles.ideaControlsCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {IDEA_MOODS.map((mood) => {
                  const active = moodFilter === mood;
                  return (
                    <Pressable
                      key={mood}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setMoodFilter(mood)}>
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {mood}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {IDEA_BUDGETS.map((budget) => {
                  const active = budgetFilter === budget;
                  return (
                    <Pressable
                      key={budget}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setBudgetFilter(budget)}>
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        Budget: {budget}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  style={[styles.filterChip, ldrOnly && styles.filterChipActive]}
                  onPress={() => setLdrOnly((prev) => !prev)}>
                  <Text style={[styles.filterText, ldrOnly && styles.filterTextActive]}>
                    LDR friendly
                  </Text>
                </Pressable>
              </ScrollView>

              <TextInput
                style={styles.input}
                placeholder="Reflection note when marking done (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={reflectionDraft}
                onChangeText={setReflectionDraft}
              />

              <Pressable
                style={styles.surpriseButton}
                onPress={() => setSurpriseIndex((prev) => prev + 1)}>
                <KnotIcon name="sparkles" size={16} color={knotTheme.surface} />
                <Text style={styles.addButtonText}>Surprise me</Text>
              </Pressable>

              {surpriseIdea ? (
                <View style={styles.surpriseCard}>
                  <Text style={styles.eventDate}>
                    Tonight’s pick · {surpriseIdea.mood} · {surpriseIdea.duration_mins}m
                  </Text>
                  <Text style={styles.eventTitle}>{surpriseIdea.title}</Text>
                  <Text style={styles.mutedText}>{surpriseIdea.description}</Text>
                </View>
              ) : null}
            </View>

            {filteredIdeas.map((idea) => {
              const completed = ideasQuery.data?.completedIds.has(idea.id) ?? false;
              return (
                <View key={idea.id} style={styles.ideaCard}>
                  <View style={styles.eventHeader}>
                    <Text style={styles.eventDate}>
                      {idea.mood} · {idea.budget} · {idea.duration_mins} min
                    </Text>
                    {idea.ldr_friendly ? <Text style={styles.ownerBadge}>LDR ok</Text> : null}
                  </View>
                  <Text style={styles.eventTitle}>{idea.title}</Text>
                  <Text style={styles.mutedText}>{idea.description}</Text>
                  <View style={styles.modeSwitchRow}>
                    <Pressable
                      style={styles.filterChip}
                      onPress={() => {
                        setEditingEventId(null);
                        setTitle(idea.title);
                        setEventType('date_night');
                        setIsAddOpen(true);
                      }}>
                      <Text style={styles.filterText}>Schedule on calendar</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.filterChip, completed && styles.filterChipActive]}
                      disabled={completed}
                      onPress={() => void markIdeaCompleted.mutateAsync(idea.id)}>
                      <View style={styles.iconRow}>
                        {completed ? <KnotIcon name="check" size={13} color={knotTheme.surface} /> : null}
                        <Text style={[styles.filterText, completed && styles.filterTextActive]}>
                          {completed ? 'Completed' : 'Mark done'}
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </>
        ) : (
          <>
            <View style={styles.topActions}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                <Pressable
                  style={[styles.filterChip, filterType === 'all' && styles.filterChipActive]}
                  onPress={() => setFilterType('all')}>
                  <Text style={[styles.filterText, filterType === 'all' && styles.filterTextActive]}>
                    All
                  </Text>
                </Pressable>
                {EVENT_TYPES.map((item) => {
                  const active = filterType === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setFilterType(item.id)}>
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add new calendar event"
                style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.88, transform: [{ scale: 0.97 }] }]}
                onPress={openCreateSheet}>
                <KnotIcon name="plus" size={15} color={knotTheme.surface} />
                <Text style={styles.addButtonText}>Event</Text>
              </Pressable>
            </View>

            <View style={styles.gridCard}>
              <View style={styles.gridHeader}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                  style={({ pressed }) => [styles.monthNavBtn, pressed && { opacity: 0.75 }]}
                  onPress={() =>
                    setMonthCursor((prev) =>
                      prev.month === 0
                        ? { year: prev.year - 1, month: 11 }
                        : { year: prev.year, month: prev.month - 1 },
                    )
                  }>
                  <KnotIcon name="chevron-left" size={18} color={knotTheme.plum} />
                </Pressable>
                <Text style={styles.gridTitle}>{monthLabel}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                  style={({ pressed }) => [styles.monthNavBtn, pressed && { opacity: 0.75 }]}
                  onPress={() =>
                    setMonthCursor((prev) =>
                      prev.month === 11
                        ? { year: prev.year + 1, month: 0 }
                        : { year: prev.year, month: prev.month + 1 },
                    )
                  }>
                  <KnotIcon name="chevron-right" size={18} color={knotTheme.plum} />
                </Pressable>
              </View>

              <View style={styles.weekRow}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                  <Text key={`${d}-${idx}`} style={styles.weekDayText}>
                    {d}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {Array.from({ length: firstWeekday }).map((_, idx) => (
                  <View key={`pad-${idx}`} style={styles.dayCell} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const iso = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
                  const markers = eventOwnerByDate.get(iso);
                  const isPeriodDay = cycleCalendarQuery.data?.periodDates.has(iso) ?? false;
                  const isOvulationDay = cycleCalendarQuery.data?.ovulationDate === iso;
                  const active = selectedDay === iso;
                  return (
                    <Pressable
                      key={iso}
                      style={[styles.dayCell, active && styles.dayCellActive]}
                      onPress={() => {
                        setSelectedDay((prev) => (prev === iso ? null : iso));
                        setEventDate(iso);
                      }}>
                      <Text style={[styles.dayText, active && styles.dayTextActive]}>{dayNum}</Text>
                      <View style={styles.dotsRow}>
                        {markers?.mine ? <View style={[styles.dot, { backgroundColor: knotTheme.coral }]} /> : null}
                        {markers?.partner ? <View style={[styles.dot, { backgroundColor: knotTheme.plum }]} /> : null}
                        {isPeriodDay ? <View style={[styles.dot, { backgroundColor: knotTheme.coralInk }]} /> : null}
                        {isOvulationDay ? <View style={[styles.dot, { backgroundColor: knotTheme.success }]} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: knotTheme.coral }]} />
                  <Text style={styles.legendText}>You</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: knotTheme.plum }]} />
                  <Text style={styles.legendText}>{partnerName}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: knotTheme.coralInk }]} />
                  <Text style={styles.legendText}>Cycle</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: knotTheme.success }]} />
                  <Text style={styles.legendText}>Fertile</Text>
                </View>
              </View>

              {selectedDay ? (
                <Pressable hitSlop={knotHitSlop} onPress={() => setSelectedDay(null)}>
                  <Text style={styles.clearDayText}>Showing {selectedDay} · Tap to show all dates</Text>
                </Pressable>
              ) : null}
              {calendarFeedback ? <KnotFeedbackBanner tone="success" message={calendarFeedback} /> : null}
            </View>

            {listQuery.isLoading ? (
              <KnotSkeletonCard lines={2} />
            ) : events.length === 0 ? (
              <KnotEmptyState
                icon="calendar"
                title={selectedDay ? `No plans on ${selectedDay}` : 'No events yet'}
                description="Add date nights, anniversaries, or reminders — both of you see updates in realtime."
                actionLabel="Add event"
                onAction={openCreateSheet}
              />
            ) : (
              events.map((item) => {
                const isMine = item.created_by === userId;
                return (
                  <View key={item.id} style={styles.eventCard}>
                    <View style={styles.eventContent}>
                      <View style={styles.eventHeader}>
                        <View style={styles.iconRow}>
                          <View style={[styles.eventTypeDot, { backgroundColor: item.color }]} />
                          <Text style={styles.eventDate}>
                            {item.event_date}
                            {item.all_day ? ' · All day' : item.start_time ? ` · ${item.start_time}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.ownerBadge}>{isMine ? 'You' : partnerName}</Text>
                      </View>
                      <Text style={styles.eventTitle}>{item.title}</Text>
                      {item.description ? (
                        <Text style={styles.mutedText}>{item.description}</Text>
                      ) : null}
                      {item.location ? (
                        <View style={styles.iconRow}>
                          <KnotIcon name="pin" size={14} color={knotTheme.textSecondary} />
                          <Text style={styles.mutedText}>{item.location}</Text>
                        </View>
                      ) : null}
                      <View style={styles.modeSwitchRow}>
                        <Pressable
                          hitSlop={knotHitSlop}
                          accessibilityRole="button"
                          style={styles.filterChip}
                          onPress={() => void exportToPhoneCalendar(item)}>
                          <Text style={styles.filterText}>Add to phone</Text>
                        </Pressable>
                        <Pressable
                          hitSlop={knotHitSlop}
                          accessibilityRole="button"
                          style={styles.filterChip}
                          onPress={() => openEditSheet(item)}>
                          <Text style={styles.filterText}>Edit</Text>
                        </Pressable>
                        {isMine ? (
                          <Pressable
                            hitSlop={knotHitSlop}
                            accessibilityRole="button"
                            style={styles.deleteChip}
                            onPress={() => void deleteEvent.mutateAsync(item.id)}>
                            <Text style={styles.deleteText}>Remove</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      <KnotBottomSheet
        visible={isAddOpen}
        title={editingEventId ? 'Edit calendar event' : 'New calendar event'}
        onDismiss={() => setIsAddOpen(false)}>
        <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            accessibilityLabel="Event title"
            placeholder="e.g., Dinner date"
            placeholderTextColor={knotTheme.textMuted}
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            accessibilityLabel="Event date"
            placeholder="YYYY-MM-DD"
            placeholderTextColor={knotTheme.textMuted}
            value={eventDate}
            onChangeText={setEventDate}
          />

          <View style={styles.switchRow}>
            <Text style={styles.label}>All-day event</Text>
            <Switch
              value={allDay}
              onValueChange={setAllDay}
              trackColor={{ true: knotTheme.plum, false: knotTheme.borderStrong }}
            />
          </View>

          {!allDay ? (
            <>
              <Text style={styles.label}>Start time</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="Start time"
                placeholder="e.g., 19:30"
                placeholderTextColor={knotTheme.textMuted}
                value={startTime}
                onChangeText={setStartTime}
              />
            </>
          ) : null}

          <Text style={styles.label}>Type</Text>
          <View style={styles.typeWrap}>
            {EVENT_TYPES.map((item) => {
              const active = eventType === item.id;
              return (
                <Pressable
                  key={item.id}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setEventType(item.id)}>
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {!editingEventId ? (
            <>
              <Text style={styles.label}>Push reminder</Text>
              <View style={styles.typeWrap}>
                {REMINDER_OFFSETS.map((item) => {
                  const active = reminderId === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setReminderId(item.id)}>
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={styles.label}>Location (optional)</Text>
          <TextInput
            style={styles.input}
            accessibilityLabel="Location"
            placeholder="Restaurant, park, or video link"
            placeholderTextColor={knotTheme.textMuted}
            value={location}
            onChangeText={setLocation}
          />

          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput
            style={styles.input}
            accessibilityLabel="Notes"
            placeholder="Details or reminders"
            placeholderTextColor={knotTheme.textMuted}
            value={description}
            onChangeText={setDescription}
          />

          {formError ? <KnotFeedbackBanner tone="error" message={formError} /> : null}

          <KnotButton
            label={
              createEvent.isPending || updateEvent.isPending
                ? 'Saving...'
                : editingEventId
                  ? 'Save changes'
                  : 'Save event'
            }
            icon="check"
            variant="primary"
            loading={createEvent.isPending || updateEvent.isPending}
            onPress={handleSave}
          />
        </ScrollView>
      </KnotBottomSheet>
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
    gap: 14,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  filterRow: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surface,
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
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: knotTheme.coralButton,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
  },
  addButtonText: {
    color: knotTheme.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  mutedText: {
    fontSize: 13,
    color: knotTheme.textSecondary,
  },
  eventCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: knotTheme.border,
    overflow: 'hidden',
  },
  eventTypeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eventContent: {
    flex: 1,
    padding: 14,
    gap: 6,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventDate: {
    fontSize: 12,
    fontWeight: '700',
    color: knotTheme.plum,
    textTransform: 'capitalize',
  },
  ownerBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: knotTheme.textSecondary,
    backgroundColor: knotTheme.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.textPrimary,
  },
  deleteChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: knotTheme.dangerBg,
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.danger,
  },
  input: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surface,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: knotTheme.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  typeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
  errorText: {
    fontSize: 13,
    color: knotTheme.danger,
  },
  modeSwitchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surface,
  },
  ideaControlsCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 10,
  },
  surpriseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: knotTheme.coralButton,
    borderRadius: 12,
    paddingVertical: 11,
  },
  surpriseCard: {
    backgroundColor: knotTheme.coralTint,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    gap: 4,
  },
  ideaCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 6,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sheetBody: {
    gap: 12,
    paddingBottom: 20,
  },
  gridCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 8,
  },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthNavBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: knotTheme.surfaceMuted,
  },
  monthNavText: {
    fontSize: 18,
    fontWeight: '700',
    color: knotTheme.plum,
  },
  gridTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekDayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: knotTheme.textMuted,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 8,
    gap: 2,
  },
  dayCellActive: {
    backgroundColor: knotTheme.plum,
  },
  dayText: {
    ...knotTabularNumbers,
    fontSize: 13,
    fontWeight: '600',
    color: knotTheme.textPrimary,
  },
  dayTextActive: {
    color: knotTheme.surface,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    height: 5,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 999,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: knotTheme.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
    color: knotTheme.textSecondary,
  },
  clearDayText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.plum,
    textAlign: 'center',
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.success,
    textAlign: 'center',
  },
});
