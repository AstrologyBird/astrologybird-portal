import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { sendMail } from '../../../../lib/readers';
import { mailReaderDigest, waitingCount } from '../../../../lib/questions';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Daily: each listed reader who hasn't stopped it gets one mail when new, unanswered questions
// came in since their last mail. No new questions, no mail.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('unauthorized', { status: 401 });
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: 'missing SUPABASE_SECRET_KEY' }, { status: 503 });

  const { data: open } = await admin.from('questions').select('id, topic, body, created_at')
    .eq('status', 'live').is('answered_at', null).order('created_at', { ascending: false }).limit(50);
  if (!open?.length) return Response.json({ sent: 0 });
  const waiting = await waitingCount(admin);
  const { data: readers } = await admin.from('readers').select('id, display_name').eq('status', 'listed');
  const { data: privs } = await admin.from('reader_private').select('reader_id, email, question_mail, questions_mailed_at')
    .in('reader_id', (readers ?? []).map((r) => r.id));
  let sent = 0;
  for (const r of readers ?? []) {
    const priv = privs?.find((p) => p.reader_id === r.id);
    if (!priv?.email || !priv.question_mail) continue;
    const last = priv.questions_mailed_at ? new Date(priv.questions_mailed_at).getTime() : 0;
    const fresh = open.filter((q) => new Date(q.created_at).getTime() > last);
    if (!fresh.length) continue;
    const ok = await sendMail({ to: priv.email, ...mailReaderDigest(r.display_name.split(' ')[0], fresh, waiting, r.id) });
    if (ok) {
      sent++;
      await admin.from('reader_private').update({ questions_mailed_at: new Date().toISOString() }).eq('reader_id', r.id);
    }
  }
  return Response.json({ sent });
}
