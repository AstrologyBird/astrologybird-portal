import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { FREE_SECONDS, blockedIds, bodyProblem, dmFor, isRoom, loungeContext, otherOf, usedSeconds } from '../../../../lib/lounge';
import { STRIKES_TO_REMOVE, addStrike, checkMessage, mailModeration, stopLink } from '../../../../lib/moderation';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function session() {
  const admin = supabaseAdmin();
  if (!admin) return { error: json({ error: 'unavailable' }, 503) } as const;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: json({ error: 'signin' }, 401) } as const;
  return { sb, admin, user } as const;
}

/** Post a message to a room ({ room, body }) or to a private chat ({ dm, body }). */
export async function POST(req: Request) {
  const s = await session();
  if ('error' in s) return s.error;
  const { sb, admin, user } = s;
  const body = await req.json().catch(() => null) as { room?: unknown; dm?: unknown; body?: unknown } | null;
  const dmId = body?.dm === undefined ? 0 : Number(body.dm);
  if (!dmId && !isRoom(body?.room)) return json({ error: 'room' }, 400);
  const text = typeof body?.body === 'string' ? body.body.trim().replace(/\n{3,}/g, '\n\n') : '';
  const problem = bodyProblem(text);
  if (problem) return json({ error: problem }, 400);

  const { me, member } = await loungeContext(sb, admin, user.id);
  if (!me) return json({ error: 'join' }, 400);
  if (me.banned_at) return json({ error: 'banned' }, 403);
  if (!member && usedSeconds(me) >= FREE_SECONDS) return json({ error: 'locked' }, 402);

  // A private chat: only its two people, only once accepted, and never after a block.
  const dm = dmId ? await dmFor(admin, user.id, dmId) : null;
  if (dmId) {
    if (!dm || dm.status !== 'accepted') return json({ error: 'gone' }, 410);
    const { hidden } = await blockedIds(admin, user.id);
    if (hidden.has(otherOf(dm, user.id))) return json({ error: 'gone' }, 410);
  }

  // Slow down floods: one message per 3 seconds, 20 per 5 minutes.
  const { data: recent } = await admin.from('lounge_messages').select('created_at')
    .eq('author_id', user.id).gte('created_at', new Date(Date.now() - 5 * 60_000).toISOString())
    .order('created_at', { ascending: false }).limit(20);
  if (recent?.length && (Date.now() - new Date(recent[0].created_at).getTime() < 3000 || recent.length >= 20)) return json({ error: 'slow' }, 429);

  // House rules: a clear violation is blocked and counts as a strike (see lib/moderation.ts).
  const room = dm ? 'dm' : body!.room as string;
  const verdict = await checkMessage(text);
  if (verdict !== 'ok' && verdict !== 'distress') {
    const strikes = await addStrike(admin, user.id, verdict, room, text);
    if (strikes >= STRIKES_TO_REMOVE) {
      await admin.from('lounge_members').update({ banned_at: new Date().toISOString() }).eq('user_id', user.id);
      const { data: sub } = await admin.from('memberships').select('stripe_subscription_id,status').eq('user_id', user.id).maybeSingle();
      const paying = Boolean(sub?.stripe_subscription_id && ['active', 'trialing', 'past_due'].includes(sub.status));
      await mailModeration({ kind: 'removed', handle: me.handle, room, body: text, category: verdict, strikes, stop: paying ? stopLink(user.id) : null });
      return json({ error: 'removed', category: verdict }, 403);
    }
    await mailModeration({ kind: 'warning', handle: me.handle, room, body: text, category: verdict, strikes });
    return json({ error: 'warning', category: verdict }, 422);
  }

  const { data, error } = await admin.from('lounge_messages').insert({ room, dm_id: dm?.id ?? null, author_id: user.id, body: text }).select('id,created_at').single();
  if (error || !data) return json({ error: 'save' }, 500);
  if (dm) await admin.from('lounge_dms').update({ last_at: data.created_at, last_by: user.id, ...(dm.a_id === user.id ? { a_read_at: data.created_at } : { b_read_at: data.created_at }) }).eq('id', dm.id);
  if (verdict === 'distress') await mailModeration({ kind: 'distress', handle: me.handle, room, body: text });
  return json({ id: data.id, at: data.created_at, handle: me.handle, sign: me.sign, placements: me.placements ?? [], support: verdict === 'distress' });
}

/** Take back your own message: ?id=123 */
export async function DELETE(req: Request) {
  const s = await session();
  if ('error' in s) return s.error;
  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'id' }, 400);
  const { error } = await s.admin.from('lounge_messages').update({ hidden_at: new Date().toISOString(), hidden_reason: 'author' })
    .eq('id', id).eq('author_id', s.user.id).is('hidden_at', null);
  return error ? json({ error: 'save' }, 500) : json({ ok: true });
}
