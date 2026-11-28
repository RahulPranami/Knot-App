import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { subscribeSharedPostgresChannel } from '@/lib/realtime';
import { useSupabaseClient } from '@/lib/supabase';
import type { Tables } from '@/types/database.types';

export interface DailyQuestionBundle {
  dailyQuestion: Tables<'daily_questions'> | null;
  question: Tables<'questions'> | null;
  myAnswer: Tables<'question_answers'> | null;
  partnerAnswer: Tables<'question_answers'> | null;
  streak: Tables<'streaks'> | null;
  bondWorld: Tables<'bond_worlds'> | null;
  todayInteractions: Tables<'pet_interactions'>[];
}

export interface HistoryQuestionItem {
  dailyQuestion: Tables<'daily_questions'>;
  question: Tables<'questions'>;
  answers: Tables<'question_answers'>[];
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Loads today's daily question, locked-reveal answers, streak, Bond world, and Realtime updates.
 */
export function useDailyConnection(coupleId?: string | null) {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  const todayKey = ['daily-connection', coupleId, userId] as const;
  const historyKey = ['question-history', coupleId] as const;

  useEffect(() => {
    if (!coupleId || !userId) return;

    return subscribeSharedPostgresChannel(supabase, `knot-home-${coupleId}-${userId}`, (channel) =>
      channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_questions' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId, userId] });
          void queryClient.invalidateQueries({ queryKey: ['question-history', coupleId] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'question_answers' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId, userId] });
          void queryClient.invalidateQueries({ queryKey: ['question-history', coupleId] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'streaks' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId, userId] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bond_worlds' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId, userId] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pet_interactions' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['daily-connection', coupleId, userId] });
        }),
    );
  }, [coupleId, queryClient, supabase, userId]);

  const todayQuery = useQuery<DailyQuestionBundle>({
    queryKey: todayKey,
    enabled: Boolean(coupleId && userId),
    queryFn: async () => {
      if (!coupleId || !userId) {
        return {
          dailyQuestion: null,
          question: null,
          myAnswer: null,
          partnerAnswer: null,
          streak: null,
          bondWorld: null,
          todayInteractions: [],
        };
      }

      const today = getTodayDateString();
      const { error: assignError } = await supabase.rpc('assign_daily_question');
      if (assignError) {
        throw assignError;
      }

      const [
        { data: dq, error: dqError },
        { data: streak, error: streakError },
        { data: bondWorld, error: bondError },
        { data: interactions, error: interactionError },
      ] = await Promise.all([
        supabase
          .from('daily_questions')
          .select('*')
          .eq('couple_id', coupleId)
          .order('question_date', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.from('streaks').select('*').eq('couple_id', coupleId).maybeSingle(),
        supabase.from('bond_worlds').select('*').eq('couple_id', coupleId).maybeSingle(),
        supabase
          .from('pet_interactions')
          .select('*')
          .eq('couple_id', coupleId)
          .eq('interaction_date', today),
      ]);

      if (dqError) throw dqError;
      if (streakError) throw streakError;
      if (bondError) throw bondError;
      if (interactionError) throw interactionError;

      let question: Tables<'questions'> | null = null;
      let answers: Tables<'question_answers'>[] = [];

      if (dq) {
        const [{ data: qRow, error: qErr }, { data: ansRows, error: ansErr }] =
          await Promise.all([
            supabase.from('questions').select('*').eq('id', dq.question_id).maybeSingle(),
            supabase.from('question_answers').select('*').eq('daily_question_id', dq.id),
          ]);
        if (qErr) throw qErr;
        if (ansErr) throw ansErr;
        question = qRow;
        answers = ansRows ?? [];
      }

      return {
        dailyQuestion: dq,
        question,
        myAnswer: answers.find((item) => item.user_id === userId) ?? null,
        partnerAnswer: answers.find((item) => item.user_id !== userId) ?? null,
        streak,
        bondWorld,
        todayInteractions: interactions ?? [],
      };
    },
  });

  const historyQuery = useQuery<HistoryQuestionItem[]>({
    queryKey: historyKey,
    enabled: Boolean(coupleId),
    queryFn: async () => {
      if (!coupleId) return [];

      const { data: dqs, error: dqErr } = await supabase
        .from('daily_questions')
        .select('*')
        .eq('couple_id', coupleId)
        .order('question_date', { ascending: false })
        .limit(30);

      if (dqErr) throw dqErr;
      if (!dqs?.length) return [];

      const questionIds = Array.from(new Set(dqs.map((row) => row.question_id)));
      const dqIds = dqs.map((row) => row.id);

      const [{ data: questions, error: qErr }, { data: answers, error: ansErr }] =
        await Promise.all([
          supabase.from('questions').select('*').in('id', questionIds),
          supabase.from('question_answers').select('*').in('daily_question_id', dqIds),
        ]);

      if (qErr) throw qErr;
      if (ansErr) throw ansErr;

      const questionMap = new Map((questions ?? []).map((item) => [item.id, item]));
      const answersByDq = new Map<string, Tables<'question_answers'>[]>();
      for (const ans of answers ?? []) {
        const bucket = answersByDq.get(ans.daily_question_id) ?? [];
        bucket.push(ans);
        answersByDq.set(ans.daily_question_id, bucket);
      }

      const items: HistoryQuestionItem[] = [];
      for (const dq of dqs) {
        const q = questionMap.get(dq.question_id);
        if (q) {
          items.push({
            dailyQuestion: dq,
            question: q,
            answers: answersByDq.get(dq.id) ?? [],
          });
        }
      }
      return items;
    },
  });

  const submitAnswer = useMutation({
    mutationFn: async ({ dqId, answer }: { dqId: string; answer: string }) => {
      const { data, error } = await supabase.rpc('submit_daily_answer', {
        dq_id: dqId,
        answer_text: answer,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: todayKey });
      void queryClient.invalidateQueries({ queryKey: historyKey });
    },
  });

  const reactToAnswer = useMutation({
    mutationFn: async ({ answerId, reaction }: { answerId: string; reaction: string }) => {
      const { error } = await supabase
        .from('question_answers')
        .update({ reaction })
        .eq('id', answerId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: todayKey });
      void queryClient.invalidateQueries({ queryKey: historyKey });
    },
  });

  const interactPet = useMutation({
    mutationFn: async (action: 'feed' | 'cuddle' | 'play' | 'sleep' | 'bathe') => {
      const { data, error } = await supabase.rpc('interact_with_pet', {
        action_name: action,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: todayKey });
    },
  });

  return {
    todayQuery,
    historyQuery,
    submitAnswer,
    reactToAnswer,
    interactPet,
  };
}
