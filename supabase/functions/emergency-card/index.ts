import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const htmlEscape = (v: string | null | undefined) =>
  (v ?? 'Not specified')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function htmlPage(title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${htmlEscape(title)}</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#FDF6F8;color:#3C192A;margin:0;padding:24px}.card{max-width:440px;margin:24px auto;background:#fff;border:1px solid #EEDCE2;border-radius:18px;padding:22px;box-shadow:0 4px 18px rgba(85,39,61,.08)}h1{margin:0 0 8px;color:#55273D;font-size:20px}.row{padding:10px 0;border-top:1px solid #F2DCE3}.label{font-size:12px;font-weight:700;color:#79354C;text-transform:uppercase}input,button{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;font-size:16px;margin-top:10px}input{border:1px solid #D5B8C3;text-align:center;letter-spacing:6px}button{background:#55273D;color:#fff;border:none;font-weight:700;cursor:pointer}.err{color:#B91C1C;font-size:13px;margin-top:8px}</style></head><body><div class="card">${body}</div></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const token = (url.searchParams.get('token') ?? '').trim();
  if (!token) {
    return htmlPage('Knot Emergency Card', '<h1>Invalid QR link</h1><p>Missing emergency token.</p>', 400);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data: tokRow } = await supabase
    .from('emergency_card_tokens')
    .select('owner_id, failed_attempts, locked_until')
    .eq('token', token)
    .maybeSingle();

  if (!tokRow) {
    return htmlPage('Knot Emergency Card', '<h1>Link revoked or invalid</h1><p>Ask the card owner to share an updated Knot QR.</p>', 404);
  }

  if (tokRow.locked_until && new Date(tokRow.locked_until).getTime() > Date.now()) {
    return htmlPage('Locked', '<h1>Temporarily locked</h1><p>Too many incorrect PIN attempts. Try again shortly.</p>', 429);
  }

  if (req.method === 'GET') {
    return htmlPage(
      'Knot Emergency Card',
      '<h1>Knot Emergency Card</h1><p>Enter the 4-digit PIN printed beside this QR or shared with medical responders.</p><form method="POST"><input type="password" inputmode="numeric" maxlength="6" name="pin" placeholder="PIN" required /><button type="submit">Unlock Emergency Summary</button></form>',
    );
  }

  const contentType = req.headers.get('content-type') ?? '';
  let pin = '';
  if (contentType.includes('application/json')) {
    const json = await req.json().catch(() => ({}));
    pin = String(json.pin ?? '').trim();
  } else {
    const form = await req.formData().catch(() => null);
    pin = String(form?.get('pin') ?? '').trim();
  }

  const { data: card } = await supabase
    .from('emergency_cards')
    .select('*')
    .eq('owner_id', tokRow.owner_id)
    .maybeSingle();

  if (!card?.pin_code || card.pin_code !== pin) {
    const nextAttempts = (tokRow.failed_attempts ?? 0) + 1;
    const lockMinutes = nextAttempts >= 10 ? 15 : nextAttempts >= 5 ? 2 : nextAttempts >= 3 ? 0.5 : 0;
    const lockedUntil = lockMinutes > 0 ? new Date(Date.now() + lockMinutes * 60_000).toISOString() : null;

    await supabase
      .from('emergency_card_tokens')
      .update({ failed_attempts: nextAttempts, locked_until: lockedUntil, updated_at: new Date().toISOString() })
      .eq('owner_id', tokRow.owner_id);

    return htmlPage(
      'Knot Emergency Card',
      '<h1>Incorrect PIN</h1><form method="POST"><input type="password" inputmode="numeric" maxlength="6" name="pin" placeholder="PIN" required /><button type="submit">Retry</button></form><p class="err">PIN did not match.</p>',
      403,
    );
  }

  await supabase
    .from('emergency_card_tokens')
    .update({ failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString() })
    .eq('owner_id', tokRow.owner_id);

  return htmlPage(
    'Verified Emergency Card',
    `<h1>Emergency Medical Summary</h1>
     <div class="row"><div class="label">Blood Type</div><div>${htmlEscape(card.blood_type)}</div></div>
     <div class="row"><div class="label">Allergies</div><div>${htmlEscape(card.allergies_summary)}</div></div>
     <div class="row"><div class="label">Critical Medications</div><div>${htmlEscape(card.meds_summary)}</div></div>
     <div class="row"><div class="label">Emergency Contact</div><div>${htmlEscape(card.emergency_contact)}</div></div>
     <div class="row"><div class="label">Primary Doctor / GP</div><div>${htmlEscape(card.gp_contact)}</div></div>`,
  );
});
