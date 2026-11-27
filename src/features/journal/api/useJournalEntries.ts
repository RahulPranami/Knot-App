import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useSupabaseClient } from '@/lib/supabase';
import type { Tables } from '@/types/database.types';

/**
 * Loads private & shared journal entries under strict Postgres RLS and syncs changes via Realtime.
 */
export function useJournalEntries(coupleId?: string | null) {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  const queryKey = ['journal-entries', coupleId, userId] as const;

  useEffect(() => {
    if (!coupleId || !userId) return;

    const channel = supabase
      .channel(`knot-journal-${coupleId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'journal_entries' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['journal-entries', coupleId, userId] });
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [coupleId, queryClient, supabase, userId]);

  const listQuery = useQuery<Tables<'journal_entries'>[]>({
    queryKey,
    enabled: Boolean(coupleId && userId),
    queryFn: async () => {
      if (!coupleId) return [];
      const { data, error } = await supabase
        .from('journal_entries')
        .select('*')
        .eq('couple_id', coupleId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },
  });

  const createEntry = useMutation({
    mutationFn: async (input: {
      title: string;
      body: string;
      mood: string;
      isPrivate: boolean;
    }) => {
      if (!coupleId || !userId) {
        throw new Error('Couple connection required');
      }
      const { error } = await supabase.from('journal_entries').insert({
        couple_id: coupleId,
        author_id: userId,
        title: input.title.trim() || null,
        body: input.body.trim(),
        mood: input.mood,
        is_private: input.isPrivate,
        published_at: input.isPrivate ? null : new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const publishEntry = useMutation({
    mutationFn: async (entryId: string) => {
      const { error } = await supabase
        .from('journal_entries')
        .update({ is_private: false, published_at: new Date().toISOString() })
        .eq('id', entryId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const deleteEntry = useMutation({
    mutationFn: async (entryId: string) => {
      const { error } = await supabase.from('journal_entries').delete().eq('id', entryId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    listQuery,
    createEntry,
    publishEntry,
    deleteEntry,
  };
}
