import { useAuth } from '@clerk/expo';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createContext, createElement, type ReactNode, useContext, useMemo } from 'react';

import type { Database } from '@/types/database.types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export type KnotSupabaseClient = SupabaseClient<Database>;

/**
 * Creates a single Clerk-authenticated Supabase client using third-party JWT access tokens.
 */
export function createClerkSupabaseClient(
  getToken: () => Promise<string | null>,
): KnotSupabaseClient {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env');
  }

  let inflightToken: Promise<string | null> | null = null;

  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    accessToken: async () => {
      if (!inflightToken) {
        inflightToken = getToken()
          .catch(() => null)
          .finally(() => {
            inflightToken = null;
          });
      }
      return inflightToken;
    },
  });
}

const SupabaseContext = createContext<KnotSupabaseClient | null>(null);

/**
 * Provides ONE shared Supabase client + Realtime connection across the entire Knot app.
 */
export function SupabaseProvider({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const client = useMemo(() => createClerkSupabaseClient(getToken), [getToken]);

  return createElement(SupabaseContext.Provider, { value: client }, children);
}

/**
 * Returns the shared singleton Supabase client from root SupabaseProvider.
 */
export function useSupabaseClient(): KnotSupabaseClient {
  const ctx = useContext(SupabaseContext);
  const { getToken } = useAuth();
  return useMemo(() => ctx ?? createClerkSupabaseClient(getToken), [ctx, getToken]);
}
