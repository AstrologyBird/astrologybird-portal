import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { stopMailKeyOk } from '../../../../lib/questions';

export const dynamic = 'force-dynamic';

/** One-click stop for the daily "new questions" mail to readers. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const r = url.searchParams.get('r') ?? '';
  const ok = /^[0-9a-f-]{36}$/.test(r) && stopMailKeyOk(r, url.searchParams.get('k'));
  const admin = ok ? supabaseAdmin() : null;
  if (admin) await admin.from('reader_private').update({ question_mail: false }).eq('reader_id', r);
  const title = admin ? 'Done. No more question e-mails.' : 'This link doesn’t work.';
  return new Response(
    `<!doctype html><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><body style="background:#0e1630;color:#f6f0e4;font-family:Arial,sans-serif;display:grid;place-items:center;min-height:90vh;text-align:center"><div><h1 style="font-family:Georgia,serif;font-weight:normal">${title}</h1><p>You can still answer questions at app.astrologybird.com/questions.</p></div></body>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}
