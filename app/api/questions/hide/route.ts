import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { hideKeyOk } from '../../../../lib/questions';

export const dynamic = 'force-dynamic';

const page = (title: string) => new Response(
  `<!doctype html><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><body style="background:#0e1630;color:#f6f0e4;font-family:Arial,sans-serif;display:grid;place-items:center;min-height:90vh"><h1 style="font-family:Georgia,serif;font-weight:normal">${title}</h1></body>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
);

/** One-click hide from the report mail in AstrologyBird's inbox. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const type = url.searchParams.get('type') ?? '';
  const id = url.searchParams.get('id') ?? '';
  if (!['q', 'a'].includes(type) || !/^\d{1,12}$/.test(id) || !hideKeyOk(type, id, url.searchParams.get('k'))) return page('This link doesn’t work.');
  const admin = supabaseAdmin();
  if (!admin) return page('Try again in a minute.');
  await admin.from(type === 'q' ? 'questions' : 'question_answers').update({ status: 'hidden' }).eq('id', Number(id));
  return page('Hidden. Nobody sees it any more.');
}
