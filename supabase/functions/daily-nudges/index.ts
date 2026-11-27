import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

interface PushMessage {
  to: string;
  sound: string;
  title: string;
  body: string;
  data: { url: string };
}

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const today = new Date().toISOString().slice(0, 10);
  const messages: PushMessage[] = [];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name, push_token')
    .not('push_token', 'is', null);

  const tokenByUser = new Map<string, string>();
  for (const p of profiles ?? []) {
    if (p.push_token && p.push_token.startsWith('ExponentPushToken')) {
      tokenByUser.set(p.id, p.push_token);
    }
  }

  const { data: dqs } = await supabase
    .from('daily_questions')
    .select('id, couple_id')
    .eq('question_date', today);

  for (const dq of dqs ?? []) {
    const [{ data: members }, { data: answers }] = await Promise.all([
      supabase.from('couple_members').select('user_id').eq('couple_id', dq.couple_id),
      supabase.from('question_answers').select('user_id').eq('daily_question_id', dq.id),
    ]);
    const answeredSet = new Set((answers ?? []).map((a) => a.user_id));
    for (const m of members ?? []) {
      if (!answeredSet.has(m.user_id)) {
        const to = tokenByUser.get(m.user_id);
        if (to) {
          messages.push({
            to,
            sound: 'default',
            title: "Today's Knot Question awaits",
            body: 'Take 1 minute to answer and keep your streak glowing.',
            data: { url: 'knot:///(tabs)/home' },
          });
        }
      }
    }
  }

  const { data: upcomingEvents } = await supabase
    .from('events')
    .select('couple_id, title, event_date')
    .eq('event_date', today);

  for (const ev of upcomingEvents ?? []) {
    const { data: members } = await supabase
      .from('couple_members')
      .select('user_id')
      .eq('couple_id', ev.couple_id);
    for (const m of members ?? []) {
      const to = tokenByUser.get(m.user_id);
      if (to) {
        messages.push({
          to,
          sound: 'default',
          title: `Today on Knot: ${ev.title}`,
          body: 'Tap to open your shared calendar.',
          data: { url: 'knot:///(tabs)/calendar' },
        });
      }
    }
  }

  if (messages.length > 0) {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  }

  return new Response(JSON.stringify({ sent: messages.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
