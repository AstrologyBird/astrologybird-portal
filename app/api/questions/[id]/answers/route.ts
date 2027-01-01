import { NextResponse } from 'next/server';
import { supabaseServer } from '../../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../../lib/supabase/admin';
import { hasContactDetails } from '../../../../../lib/no-contact';
import { checkMessage } from '../../../../../lib/moderation';
import { sendMail } from '../../../../../lib/readers';
import { A_MAX, A_MIN, mailAnswered, readerForEmail } from '../../../../../lib/questions';

export const dynamic = 'force-dynamic';

/** A listed reader answers a question. The asker gets at most one e-mail per question per 12 hours. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return NextResponse.json({ error: 'missing' }, { status: 404 });
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  if (!user) return NextResponse.json({ error: 'signin' }, { status: 401 });
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const reader = await readerForEmail(admin, user.email);
  if (!reader) return NextResponse.json({ error: 'not_reader' }, { status: 403 });

  const input = await req.json().catch(() => ({})) as { body?: string };
  const body = String(input.body ?? '').trim().replace(/\n{3,}/g, '\n\n');
  if (body.length < A_MIN || body.length > A_MAX) return NextResponse.json({ error: 'length', fields: ['body'] }, { status: 400 });
  if (hasContactDetails(body)) return NextResponse.json({ error: 'contact', fields: ['body'] }, { status: 400 });

  const { data: q } = await admin.from('questions').select('id, user_id, body, lang, notify, notified_at, answered_at').eq('id', Number(id)).eq('status', 'live').maybeSingle();
  if (!q) return NextResponse.json({ error: 'missing' }, { status: 404 });
  if (q.user_id === user.id) return NextResponse.json({ error: 'own' }, { status: 400 });

  const verdict = await checkMessage(body, 'Context: this is not a chat message but a listed reader\'s public answer to an anonymous question on AstrologyBird. Inviting the person to book a reading with them on AstrologyBird is fine and is NOT scam.');
  if (verdict !== 'ok' && verdict !== 'distress') return NextResponse.json({ error: 'rules', fields: ['body'] }, { status: 400 });

  const { error } = await admin.from('question_answers').insert({ question_id: q.id, reader_id: reader.id, body });
  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'twice' }, { status: 409 });
    console.error('answer insert failed', error);
    return NextResponse.json({ error: 'unavailable' }, { status: 500 });
  }
  const now = new Date();
  const mailNow = q.notify && (!q.notified_at || now.getTime() - new Date(q.notified_at).getTime() > 12 * 3600_000);
  await admin.from('questions').update({ answered_at: q.answered_at ?? now.toISOString(), ...(mailNow ? { notified_at: now.toISOString() } : {}) }).eq('id', q.id);
  if (mailNow) {
    const { data: asker } = await admin.auth.admin.getUserById(q.user_id);
    const to = asker?.user?.email;
    if (to) await sendMail({ to, ...mailAnswered(q.lang === 'nl' ? 'nl' : 'en', reader.display_name, q.body, body, q.id) });
  }
  return NextResponse.json({ ok: true });
}
