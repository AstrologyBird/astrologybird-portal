import { NextResponse } from 'next/server';
import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { ADMIN_TO, sendMail } from '../../../../lib/readers';
import { mailReport } from '../../../../lib/questions';

export const dynamic = 'force-dynamic';

/** Report a question or answer: AstrologyBird gets a mail with a one-click "Hide it" link. */
export async function POST(req: Request) {
  const { data: { user } } = await (await supabaseServer()).auth.getUser();
  if (!user) return NextResponse.json({ error: 'signin' }, { status: 401 });
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  const input = await req.json().catch(() => ({})) as { type?: string; id?: number };
  const kind = input.type === 'a' ? 'a' : 'q';
  const id = Number(input.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'missing' }, { status: 400 });
  if (kind === 'q') {
    const { data } = await admin.from('questions').select('body').eq('id', id).maybeSingle();
    if (!data) return NextResponse.json({ error: 'missing' }, { status: 404 });
    await sendMail({ to: ADMIN_TO, ...mailReport('q', id, data.body, '') });
  } else {
    const { data } = await admin.from('question_answers').select('body, readers(display_name)').eq('id', id).maybeSingle();
    if (!data) return NextResponse.json({ error: 'missing' }, { status: 404 });
    const r = data.readers as unknown as { display_name: string } | null;
    await sendMail({ to: ADMIN_TO, ...mailReport('a', id, data.body, r?.display_name ?? 'a reader') });
  }
  return NextResponse.json({ ok: true });
}
