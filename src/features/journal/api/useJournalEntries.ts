import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { decodeBase64Bytes } from '@/lib/base64';
import { subscribeSharedPostgresChannel } from '@/lib/realtime';
import { useSupabaseClient } from '@/lib/supabase';
import type { Tables } from '@/types/database.types';

export interface JournalMediaAttachment {
  id: string;
  entry_id: string | null;
  storage_path: string;
  caption: string | null;
  signedUrl: string | null;
}

export interface JournalEntryWithMedia extends Tables<'journal_entries'> {
  attachments: JournalMediaAttachment[];
}

export interface PendingJournalPhoto {
  base64: string;
  mimeType: string;
}

/**
 * Loads private & shared journal entries with entry photo attachments under strict Postgres RLS + Realtime sync.
 */
export function useJournalEntries(coupleId?: string | null) {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  const queryKey = ['journal-entries', coupleId, userId] as const;

  useEffect(() => {
    if (!coupleId || !userId) return;

    return subscribeSharedPostgresChannel(supabase, `knot-journal-${coupleId}-${userId}`, (channel) =>
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'journal_entries' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['journal-entries', coupleId, userId] });
      }),
    );
  }, [coupleId, queryClient, supabase, userId]);

  const listQuery = useQuery<JournalEntryWithMedia[]>({
    queryKey,
    enabled: Boolean(coupleId && userId),
    queryFn: async () => {
      if (!coupleId) return [];
      const [{ data: entries, error }, { data: mediaRows, error: mediaErr }] = await Promise.all([
        supabase
          .from('journal_entries')
          .select('*')
          .eq('couple_id', coupleId)
          .order('created_at', { ascending: false }),
        supabase
          .from('journal_media')
          .select('id, entry_id, storage_path, caption')
          .eq('couple_id', coupleId)
          .not('entry_id', 'is', null),
      ]);

      if (error) throw error;
      if (mediaErr) throw mediaErr;

      const paths = (mediaRows ?? []).map((row) => row.storage_path);
      const signedMap = new Map<string, string>();
      if (paths.length > 0) {
        const { data: signedList } = await supabase.storage
          .from('journal-media')
          .createSignedUrls(paths, 3600);
        for (const item of signedList ?? []) {
          if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
        }
      }

      const attachmentsByEntry = new Map<string, JournalMediaAttachment[]>();
      for (const media of mediaRows ?? []) {
        if (!media.entry_id) continue;
        const bucket = attachmentsByEntry.get(media.entry_id) ?? [];
        bucket.push({
          ...media,
          signedUrl: signedMap.get(media.storage_path) ?? null,
        });
        attachmentsByEntry.set(media.entry_id, bucket);
      }

      return (entries ?? []).map((entry) => ({
        ...entry,
        attachments: attachmentsByEntry.get(entry.id) ?? [],
      }));
    },
  });

  const createEntry = useMutation({
    mutationFn: async (input: {
      title: string;
      body: string;
      mood: string;
      isPrivate: boolean;
      photos?: PendingJournalPhoto[];
    }) => {
      if (!coupleId || !userId) {
        throw new Error('Couple connection required');
      }
      const { data: created, error } = await supabase
        .from('journal_entries')
        .insert({
          couple_id: coupleId,
          author_id: userId,
          title: input.title.trim() || null,
          body: input.body.trim(),
          mood: input.mood,
          is_private: input.isPrivate,
          published_at: input.isPrivate ? null : new Date().toISOString(),
        })
        .select('id')
        .single();
      if (error) throw error;

      const photos = (input.photos ?? []).slice(0, 5);
      for (let idx = 0; idx < photos.length; idx += 1) {
        const photo = photos[idx];
        const ext = (photo.mimeType.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
        const path = `${coupleId}/${created.id}/${idx}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('journal-media')
          .upload(path, decodeBase64Bytes(photo.base64), {
            contentType: photo.mimeType,
            upsert: false,
          });
        if (!upErr) {
          await supabase.from('journal_media').insert({
            couple_id: coupleId,
            entry_id: created.id,
            uploaded_by: userId,
            storage_path: path,
            caption: input.title.trim() || null,
          });
        }
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['journal-memories', coupleId] });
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
