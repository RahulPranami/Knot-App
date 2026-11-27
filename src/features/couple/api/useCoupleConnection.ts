import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSupabaseClient } from '@/lib/supabase';
import type { Tables } from '@/types/database.types';

export interface CoupleConnectionState {
  couple: Tables<'couples'> | null;
  partner: Tables<'profiles'> | null;
  activeInvite: Pick<Tables<'invites'>, 'code' | 'expires_at'> | null;
}

interface InviteRpcPayload {
  code: string;
  expires_at: string;
}

interface RedeemRpcPayload {
  couple_id: string;
  partner_id: string;
}

/**
 * Formats Supabase/PostgREST errors and detects missing Clerk Third-Party Auth config.
 */
export function formatSupabaseError(error: unknown, fallback: string): string {
  const err = error as { message?: string; code?: string; hint?: string } | null;
  const raw = err?.message || fallback;

  if (
    raw.toLowerCase().includes('jwt') ||
    raw.toLowerCase().includes('jws') ||
    raw.toLowerCase().includes('authentication required') ||
    err?.code === 'PGRST301'
  ) {
    return `${raw}. Confirm Clerk Third-Party Auth is enabled in Clerk & Supabase Dashboards (notable-seahorse-5563.clerk.accounts.dev).`;
  }

  return raw;
}

/**
 * Loads shared couple/invite state using the root singleton Supabase client (profile sync & Realtime run once in _layout).
 */
export function useCoupleConnection() {
  const { isSignedIn, userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  const queryKey = ['couple-connection', userId] as const;

  const query = useQuery<CoupleConnectionState>({
    queryKey,
    enabled: Boolean(isSignedIn && userId),
    queryFn: async () => {
      if (!userId) {
        return { couple: null, partner: null, activeInvite: null };
      }

      const { data: membership, error: memberError } = await supabase
        .from('couple_members')
        .select('couple_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (memberError) {
        throw memberError;
      }

      if (membership?.couple_id) {
        const [{ data: couple, error: coupleError }, { data: partnerRow, error: partnerError }] =
          await Promise.all([
            supabase.from('couples').select('*').eq('id', membership.couple_id).single(),
            supabase
              .from('couple_members')
              .select('user_id')
              .eq('couple_id', membership.couple_id)
              .neq('user_id', userId)
              .maybeSingle(),
          ]);

        if (coupleError) throw coupleError;
        if (partnerError) throw partnerError;

        let partner: Tables<'profiles'> | null = null;
        if (partnerRow?.user_id) {
          const { data: partnerProfile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', partnerRow.user_id)
            .maybeSingle();
          if (profileError) throw profileError;
          partner = partnerProfile;
        }

        return { couple, partner, activeInvite: null };
      }

      const { data: invite, error: inviteError } = await supabase
        .from('invites')
        .select('code, expires_at')
        .eq('creator_id', userId)
        .is('redeemed_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (inviteError) {
        throw inviteError;
      }

      return { couple: null, partner: null, activeInvite: invite };
    },
  });

  const createInvite = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('create_partner_invite');
      if (error) throw error;
      return data as unknown as InviteRpcPayload;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const redeemInvite = useMutation({
    mutationFn: async (inviteCode: string) => {
      const { data, error } = await supabase.rpc('redeem_partner_invite', {
        invite_code: inviteCode,
      });
      if (error) throw error;
      return data as unknown as RedeemRpcPayload;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const unlinkPartner = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('Not signed in');
      const { error } = await supabase.from('couple_members').delete().eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries();
    },
  });

  return {
    ...query,
    createInvite,
    redeemInvite,
    unlinkPartner,
  };
}
