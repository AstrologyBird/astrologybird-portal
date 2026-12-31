import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { mailPrivate } from '../../../../lib/lounge-mail';
import { DM_COLUMNS, DM_REQUESTS_PER_DAY, blockedIds, dmFor, loungeContext, pair, requestOpen, type DmRow } from '../../../../lib/lounge';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * Private 1:1 chats. Nobody can write to you before you say yes.
 * { handle }                       ask someone for a private chat
 * { id, action: 'accept' }         say yes to a request
 * { id, action: 'decline' }        say no to a request, take back your own, or leave a chat
 */
export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return json({ error: 'unavailable' }, 503);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: 'signin' }, 401);
  const body = await req.json().catch(() => null) as { handle?: unknown; id?: unknown; action?: unknown } | null;

  const { me } = await loungeContext(sb, admin, user.id);
  if (!me) return json({ error: 'join' }, 400);
  if (me.banned_at) return json({ error: 'banned' }, 403);

  if (body?.action === 'accept' || body?.action === 'decline') {
    const dm = await dmFor(admin, user.id, Number(body.id));
    if (!dm) return json({ error: 'input' }, 400);
    if (body.action === 'accept') {
      if (dm.requested_by === user.id || !requestOpen(dm)) return json({ error: 'input' }, 400);
      const { error } = await admin.from('lounge_dms').update({ status: 'accepted', accepted_at: new Date().toISOString() }).eq('id', dm.id);
      return error ? json({ error: 'save' }, 500) : json({ ok: true, id: dm.id });
    }
    const { error } = await admin.from('lounge_dms').update({ status: 'declined' }).eq('id', dm.id);
    return error ? json({ error: 'save' }, 500) : json({ ok: true });
  }

  if (typeof body?.handle !== 'string') return json({ error: 'input' }, 400);
  const { data: other } = await admin.from('lounge_members').select('user_id,banned_at')
    .ilike('handle', body.handle.replace(/[%_\\]/g, '\\$&')).maybeSingle();
  if (!other || other.banned_at || other.user_id === user.id) return json({ error: 'input' }, 400);
  const { hidden } = await blockedIds(admin, user.id);
  if (hidden.has(other.user_id)) return json({ error: 'input' }, 400);

  const [a, b] = pair(user.id, other.user_id);
  const { data: existing } = await admin.from('lounge_dms').select(DM_COLUMNS).eq('a_id', a).eq('b_id', b).maybeSingle<DmRow>();
  if (existing?.status === 'accepted') return json({ ok: true, id: existing.id, status: 'accepted' });
  if (existing && requestOpen(existing)) {
    // They already asked you: asking back is the same as saying yes.
    if (existing.requested_by !== user.id) {
      await admin.from('lounge_dms').update({ status: 'accepted', accepted_at: new Date().toISOString() }).eq('id', existing.id);
      return json({ ok: true, id: existing.id, status: 'accepted' });
    }
    return json({ ok: true, id: existing.id, status: 'sent' });
  }
  // Someone who said no (or left) is not asked again by the same person.
  if (existing?.status === 'declined' && existing.requested_by === user.id) return json({ error: 'closed' }, 409);

  const { count } = await admin.from('lounge_dms').select('id', { count: 'exact', head: true })
    .eq('requested_by', user.id).gte('created_at', new Date(Date.now() - 86_400_000).toISOString());
  if ((count ?? 0) >= DM_REQUESTS_PER_DAY) return json({ error: 'slow' }, 429);

  const row = { a_id: a, b_id: b, requested_by: user.id, status: 'pending', created_at: new Date().toISOString(), accepted_at: null, last_at: null, last_by: null };
  const { data, error } = existing
    ? await admin.from('lounge_dms').update(row).eq('id', existing.id).select('id').single()
    : await admin.from('lounge_dms').insert(row).select('id').single();
  if (error || !data) return json({ error: 'save' }, 500);
  await mailPrivate(admin, other.user_id, me.handle, 'request');
  return json({ ok: true, id: data.id, status: 'sent' });
}
