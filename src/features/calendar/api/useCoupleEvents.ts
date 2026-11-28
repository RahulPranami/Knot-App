import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { subscribeSharedPostgresChannel } from '@/lib/realtime';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';
import type { Tables } from '@/types/database.types';

export type CalendarEventType = 'event' | 'date_night' | 'anniversary' | 'reminder';

function colorForEventType(eventType: CalendarEventType): string {
  if (eventType === 'date_night') return knotTheme.coral;
  if (eventType === 'anniversary') return knotTheme.plum;
  return knotTheme.warning;
}

/**
 * Loads shared couple calendar events ordered by date and keeps them synced via Realtime.
 */
export function useCoupleEvents(coupleId?: string | null) {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!coupleId) return;

    return subscribeSharedPostgresChannel(supabase, `knot-events-${coupleId}`, (channel) =>
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['couple-events', coupleId] });
      }),
    );
  }, [coupleId, queryClient, supabase]);

  const listQuery = useQuery<Tables<'events'>[]>({
    queryKey: ['couple-events', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      if (!coupleId) return [];
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('couple_id', coupleId)
        .order('event_date', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const createEvent = useMutation({
    mutationFn: async (input: {
      title: string;
      eventDate: string;
      eventType: CalendarEventType;
      location: string;
      startTime: string;
      allDay: boolean;
      description?: string;
    }) => {
      if (!coupleId || !userId) {
        throw new Error('Couple connection required');
      }

      const { error } = await supabase.from('events').insert({
        couple_id: coupleId,
        created_by: userId,
        title: input.title.trim(),
        event_date: input.eventDate.trim(),
        event_type: input.eventType,
        location: input.location.trim() || null,
        description: input.description?.trim() || null,
        start_time: input.allDay ? null : input.startTime.trim() || null,
        all_day: input.allDay,
        color: colorForEventType(input.eventType),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['couple-events', coupleId] });
    },
  });

  const updateEvent = useMutation({
    mutationFn: async (input: {
      id: string;
      title: string;
      eventDate: string;
      eventType: CalendarEventType;
      location: string;
      startTime: string;
      allDay: boolean;
      description?: string;
    }) => {
      const { error } = await supabase
        .from('events')
        .update({
          title: input.title.trim(),
          event_date: input.eventDate.trim(),
          event_type: input.eventType,
          location: input.location.trim() || null,
          description: input.description?.trim() || null,
          start_time: input.allDay ? null : input.startTime.trim() || null,
          all_day: input.allDay,
          color: colorForEventType(input.eventType),
        })
        .eq('id', input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['couple-events', coupleId] });
    },
  });

  const deleteEvent = useMutation({
    mutationFn: async (eventId: string) => {
      const { error } = await supabase.from('events').delete().eq('id', eventId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['couple-events', coupleId] });
    },
  });

  return {
    listQuery,
    createEvent,
    updateEvent,
    deleteEvent,
  };
}
