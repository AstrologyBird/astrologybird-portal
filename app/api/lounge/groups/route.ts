import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { GROUPS_PER_PERSON, GROUP_MAX_PEOPLE, blockedIds, bodyProblem, loungeContext } from '../../../../lib/lounge';
import { checkMessage } from '../../../../lib/moderation';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const INVITES_PER_DAY = 20;

/**
 * Invite people by handle. Skips unknown, banned and blocked people and anyone already in it,
 * keeps the circle at GROUP_MAX_PEOPLE, and returns how many were invited.
 */
async function invite(admin: SupabaseClient, userId: string, groupId: number, handles: string[]): Promise<number> {
  const clean = [...new Set(handles.map((h) => h.trim().replace(/^@/, '')).filter((h) => /^[A-Za-z0-9_.-]{3,20}$/.test(h)))].slice(0, GROUP_MAX_PEOPLE);
  if (!clean.length) return 0;
  const [{ hidden }, { count: inGroup }, { count: today }] = await Promise.all([
    blockedIds(admin, userId),
    admin.from('lounge_group_members').select('user_id', { count: 'exact', head: true }).eq('group_id', groupId),
    admin.from('lounge_group_members').select('user_id', { count: 'exact', head: true }).eq('invited_by', userId).gte('created_at', new Date(Date.now() - 86_400_000).toISOString()),
  ]);
  const room = Math.min(GROUP_MAX_PEOPLE - (inGroup ?? 0), INVITES_PER_DAY - (today ?? 0));
  if (room <= 0) return 0;
  const people: string[] = [];
  for (const h of clean) {
    const { data } = await admin.from('lounge_members').select('user_id,banned_at').ilike('handle', h.replace(/[%_\\]/g, '\\$&')).maybeSingle();
    if (data && !data.banned_at && data.user_id !== userId && !hidden.has(data.user_id)) people.push(data.user_id);
  }
  const rows = people.slice(0, room).map((id) => ({ group_id: groupId, user_id: id, status: 'invited', invited_by: userId }));
  if (!rows.length) return 0;
  const { error } = await admin.from('lounge_group_members').upsert(rows, { onConflict: 'group_id,user_id', ignoreDuplicates: true });
  return error ? 0 : rows.length;
}

/**
 * Circles: small invite-only groups.
 * { name, handles }                make one and invite people
 * { id, handles }                  invite more (only the person who made it)
 * { id, action: 'accept' }         join after an invite
 * { id, action: 'leave' }          say no to an invite, or leave; a circle with nobody left closes
 */
export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return json({ error: 'unavailable' }, 503);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: 'signin' }, 401);
  const body = await req.json().catch(() => null) as { name?: unknown; handles?: unknown; id?: unknown; action?: unknown } | null;
  const { me } = await loungeContext(sb, admin, user.id);
  if (!me) return json({ error: 'join' }, 400);
  if (me.banned_at) return json({ error: 'banned' }, 403);
  const handles = Array.isArray(body?.handles) ? body.handles.filter((h): h is string => typeof h === 'string') : [];
  const id = Number(body?.id);

  if (body?.action === 'accept' || body?.action === 'leave') {
    const { data: row } = await admin.from('lounge_group_members').select('status').eq('group_id', id).eq('user_id', user.id).maybeSingle();
    if (!row) return json({ error: 'input' }, 400);
    if (body.action === 'accept') {
      await admin.from('lounge_group_members').update({ status: 'joined' }).eq('group_id', id).eq('user_id', user.id);
      return json({ ok: true, id });
    }
    await admin.from('lounge_group_members').delete().eq('group_id', id).eq('user_id', user.id);
    const { count } = await admin.from('lounge_group_members').select('user_id', { count: 'exact', head: true }).eq('group_id', id).eq('status', 'joined');
    if (!count) await admin.from('lounge_groups').update({ closed_at: new Date().toISOString() }).eq('id', id);
    return json({ ok: true });
  }

  if (body?.id !== undefined) {
    const { data: g } = await admin.from('lounge_groups').select('created_by,closed_at').eq('id', id).maybeSingle();
    if (!g || g.closed_at || g.created_by !== user.id) return json({ error: 'input' }, 400);
    return json({ ok: true, invited: await invite(admin, user.id, id, handles) });
  }

  // A new circle. Its name follows the house rules too, but a bad name is simply refused.
  const name = typeof body?.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 3 || name.length > 40 || bodyProblem(name)) return json({ error: 'name' }, 400);
  const verdict = await checkMessage(name);
  if (verdict !== 'ok' && verdict !== 'distress') return json({ error: 'name' }, 400);
  const { count: open } = await admin.from('lounge_groups').select('id', { count: 'exact', head: true }).eq('created_by', user.id).is('closed_at', null);
  if ((open ?? 0) >= GROUPS_PER_PERSON) return json({ error: 'tooMany' }, 429);

  const { data: g, error } = await admin.from('lounge_groups').insert({ name, created_by: user.id }).select('id').single();
  if (error || !g) return json({ error: 'save' }, 500);
  await admin.from('lounge_group_members').insert({ group_id: g.id, user_id: user.id, status: 'joined', invited_by: user.id });
  const invited = await invite(admin, user.id, g.id, handles);
  return json({ ok: true, id: g.id, invited });
}
