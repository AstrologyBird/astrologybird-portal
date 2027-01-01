import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { READER_COLUMNS, adminKeyOk, mailApproved, mailDeclined, sendMail, type Reader } from '../../../../lib/readers';

// The one click for AstrologyBird: OK (listed + welcome e-mail) or Not a match (kind e-mail).
// Called by the buttons on /admin/readers/<id>, which is opened from the review e-mail.
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const form = await req.formData();
  const id = String(form.get('id') || '');
  const k = String(form.get('k') || '');
  const action = String(form.get('action') || '');
  if (!/^[0-9a-f-]{36}$/.test(id) || !adminKeyOk(id, k)) return new Response('Forbidden', { status: 403 });
  const admin = supabaseAdmin();
  if (!admin) return new Response('Unavailable', { status: 503 });

  const { data: reader } = await admin.from('readers').select(READER_COLUMNS).eq('id', id).maybeSingle();
  const { data: priv } = await admin.from('reader_private').select('email, application_id').eq('reader_id', id).maybeSingle();
  if (!reader || !priv) return new Response('Not found', { status: 404 });
  const r = reader as Reader;
  const back = (done: string) => Response.redirect(new URL(`/admin/readers/${id}?k=${encodeURIComponent(k)}&done=${done}`, req.url), 303);
  const now = new Date().toISOString();

  if (action === 'approve') {
    if (r.status === 'listed') return back('approved');
    const { count } = await admin.from('reader_offers').select('id', { count: 'exact', head: true }).eq('reader_id', id);
    if (!count) return back('nooffers');
    await admin.from('readers').update({ status: 'listed', reviewed_at: now }).eq('id', id);
    if (priv.application_id) await admin.from('reader_applications').update({ status: 'accepted' }).eq('id', priv.application_id);
    await sendMail({ to: priv.email, ...mailApproved(r) });
    return back('approved');
  }
  if (action === 'decline') {
    if (r.status === 'declined') return back('declined');
    await admin.from('readers').update({ status: 'declined', reviewed_at: now }).eq('id', id);
    if (priv.application_id) await admin.from('reader_applications').update({ status: 'declined' }).eq('id', priv.application_id);
    await sendMail({ to: priv.email, ...mailDeclined(r) });
    return back('declined');
  }
  if (action === 'pause' && r.status === 'listed') {
    await admin.from('readers').update({ status: 'paused', reviewed_at: now }).eq('id', id);
    return back('paused');
  }
  if (action === 'relist' && r.status === 'paused') {
    await admin.from('readers').update({ status: 'listed', reviewed_at: now }).eq('id', id);
    return back('approved');
  }
  return back('none');
}
