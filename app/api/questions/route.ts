import { NextResponse } from 'next/server';
import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { hasContactDetails } from '../../../lib/no-contact';
import { checkMessage } from '../../../lib/moderation';
import { ASK_PER_DAY, Q_MAX, Q_MIN, TOPICS, type Topic } from '../../../lib/questions';

export const dynamic = 'force-dynamic';

/** Ask a question. Signed-in only; shown without a name. Checked like a club chat message. */
export async function POST(req: Request) {
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  if (!user) return NextResponse.json({ error: 'signin' }, { status: 401 });
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const input = await req.json().catch(() => ({})) as { topic?: string; body?: string; lang?: string };
  const body = String(input.body ?? '').trim().replace(/\n{3,}/g, '\n\n');
  const topic: Topic = (TOPICS as readonly string[]).includes(String(input.topic)) ? (input.topic as Topic) : 'other';
  if (body.length < Q_MIN || body.length > Q_MAX) return NextResponse.json({ error: 'length', fields: ['body'] }, { status: 400 });
  if (hasContactDetails(body)) return NextResponse.json({ error: 'contact', fields: ['body'] }, { status: 400 });

  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await admin.from('questions').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
  if ((count ?? 0) >= ASK_PER_DAY) return NextResponse.json({ error: 'limit' }, { status: 429 });

  const verdict = await checkMessage(body, 'Context: this is not a chat message but an anonymous public question to astrology and tarot readers. Naming a first name or an ex is fine.');
  if (verdict === 'distress') return NextResponse.json({ error: 'distress' }, { status: 400 });
  if (verdict !== 'ok') return NextResponse.json({ error: 'rules', fields: ['body'] }, { status: 400 });

  const { data, error } = await admin.from('questions')
    .insert({ user_id: user.id, topic, body, lang: input.lang === 'nl' ? 'nl' : 'en' }).select('id').single();
  if (error || !data) {
    console.error('question insert failed', error);
    return NextResponse.json({ error: 'unavailable' }, { status: 500 });
  }
  return NextResponse.json({ id: data.id });
}
