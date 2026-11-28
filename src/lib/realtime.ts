import type { RealtimeChannel } from '@supabase/supabase-js';

import type { KnotSupabaseClient } from './supabase';

interface SharedChannelEntry {
  channel: RealtimeChannel;
  refs: number;
}

const sharedRegistry = new WeakMap<KnotSupabaseClient, Map<string, SharedChannelEntry>>();
let channelSeq = 0;

function getClientMap(supabase: KnotSupabaseClient): Map<string, SharedChannelEntry> {
  let map = sharedRegistry.get(supabase);
  if (!map) {
    map = new Map<string, SharedChannelEntry>();
    sharedRegistry.set(supabase, map);
  }
  return map;
}

/**
 * Ref-counted Postgres-changes Realtime channel helper.
 * Deduplicates simultaneous subscribers (e.g. Home/Connect/More sharing `useDailyConnection`)
 * and gives each fresh subscription cycle a unique topic suffix so async `removeChannel` teardown
 * can never collide with a remount and throw "cannot add postgres_changes callbacks after subscribe()".
 */
export function subscribeSharedPostgresChannel(
  supabase: KnotSupabaseClient,
  channelKey: string,
  configure: (channel: RealtimeChannel) => RealtimeChannel,
): () => void {
  const map = getClientMap(supabase);
  const existing = map.get(channelKey);
  if (existing) {
    existing.refs += 1;
    return () => {
      existing.refs -= 1;
      if (existing.refs <= 0) {
        map.delete(channelKey);
        void supabase.removeChannel(existing.channel).catch(() => {});
      }
    };
  }

  channelSeq += 1;
  const uniqueTopic = `${channelKey}-${channelSeq}`;
  const channel = configure(supabase.channel(uniqueTopic)).subscribe();
  const entry: SharedChannelEntry = { channel, refs: 1 };
  map.set(channelKey, entry);

  return () => {
    entry.refs -= 1;
    if (entry.refs <= 0) {
      if (map.get(channelKey) === entry) {
        map.delete(channelKey);
      }
      void supabase.removeChannel(entry.channel).catch(() => {});
    }
  };
}
