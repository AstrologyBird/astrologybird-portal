import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import {
  FREE_MINUTES, FREE_RESET, HANDLE_RE, ONLINE_WINDOW_S, ROOMS, blockedIds, cleanPlacements, dmFor, isRoom, loungeContext,
  otherOf, requestOpen, tick, DM_COLUMNS, type DmRow, type LoungeMember, type Placement,
} from '../../../lib/lounge';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const PAGE = 60;

async function session() {
  const admin = supabaseAdmin();
  if (!admin) return { error: json({ error: 'unavailable' }, 503) } as const;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: json({ error: 'signin' }, 401) } as const;
  return { sb, admin, user } as const;
}

const meOf = (m: LoungeMember) => ({ handle: m.handle, sign: m.sign, placements: m.placements ?? [] });

/**
 * The private chats someone sees: accepted ones, requests to them that wait for an answer,
 * and their own requests that are still open. Never with anyone they blocked or who blocked them.
 */
async function dmList(admin: SupabaseClient, userId: string, hidden: Set<string>) {
  const { data } = await admin.from('lounge_dms').select(DM_COLUMNS)
    .or(`a_id.eq.${userId},b_id.eq.${userId}`).neq('status', 'declined')
    .order('last_at', { ascending: false, nullsFirst: false }).limit(50);
  const rows = ((data ?? []) as DmRow[]).filter((d) => !hidden.has(otherOf(d, userId)) && (d.status === 'accepted' || requestOpen(d)));
  if (!rows.length) return [];
  const { data: people } = await admin.from('lounge_members').select('user_id,handle,placements,banned_at').in('user_id', rows.map((d) => otherOf(d, userId)));
  const by = new Map((people ?? []).map((p) => [p.user_id as string, p]));
  return rows.flatMap((d) => {
    const o = by.get(otherOf(d, userId));
    if (!o || o.banned_at) return [];
    const read = d.a_id === userId ? d.a_read_at : d.b_read_at;
    return [{
      id: d.id, handle: o.handle as string, placements: (o.placements ?? []) as Placement[],
      status: d.status === 'accepted' ? 'accepted' : d.requested_by === userId ? 'sent' : 'incoming',
      unread: d.status === 'accepted' && !!d.last_at && d.last_by !== userId && (!read || read < d.last_at),
    }];
  });
}

/**
 * Polled by the chat every few seconds while the tab is visible.
 * ?room=awake&after=123 returns room messages newer than 123 (or the last page);
 * ?dm=7&after=123 does the same for a private chat. Each poll also counts the free
 * minutes of non-members and returns the list of private chats.
 */
export async function GET(req: Request) {
  const s = await session();
  if ('error' in s) return s.error;
  const { sb, admin, user } = s;
  const url = new URL(req.url);
  const room = url.searchParams.get('room');
  const dmId = Number(url.searchParams.get('dm') ?? 0) || 0;
  const after = Number(url.searchParams.get('after') ?? 0) || 0;

  const { me, member } = await loungeContext(sb, admin, user.id);
  const base = { member, freeMinutes: FREE_MINUTES, freeReset: FREE_RESET, rooms: ROOMS };
  if (!me) return json({ ...base, me: null });
  if (me.banned_at) return json({ ...base, me: meOf(me), banned: true });
  if (!dmId && !isRoom(room)) return json({ error: 'room' }, 400);

  const { hidden, mine } = await blockedIds(admin, user.id);
  let dm: DmRow | null = null;
  if (dmId) {
    dm = await dmFor(admin, user.id, dmId);
    if (!dm || dm.status !== 'accepted' || hidden.has(otherOf(dm, user.id))) return json({ ...base, me: meOf(me), gone: true, dms: await dmList(admin, user.id, hidden) });
  }

  const left = await tick(admin, me, dm ? 'dm' : room as (typeof ROOMS)[number], member);
  if (left === 0) return json({ ...base, me: meOf(me), left: 0, locked: true, messages: [], dms: [] });

  let q = admin.from('lounge_messages')
    .select('id,author_id,body,created_at,author:lounge_members!inner(handle,sign,placements)')
    .is('hidden_at', null).order('id', { ascending: false }).limit(PAGE);
  q = dm ? q.eq('dm_id', dm.id) : q.eq('room', room!);
  if (after > 0) q = q.gt('id', after);
  const since = new Date(Date.now() - ONLINE_WINDOW_S * 1000).toISOString();
  const [{ data: rows }, { count: online }, { data: blockedRows }, dms] = await Promise.all([
    q,
    admin.from('lounge_members').select('user_id', { count: 'exact', head: true }).gte('last_seen_at', since).is('banned_at', null),
    mine.length ? admin.from('lounge_members').select('user_id,handle').in('user_id', mine) : Promise.resolve({ data: [] as { user_id: string; handle: string }[] }),
    dmList(admin, user.id, hidden),
    dm ? admin.from('lounge_dms').update(dm.a_id === user.id ? { a_read_at: new Date().toISOString() } : { b_read_at: new Date().toISOString() }).eq('id', dm.id) : null,
  ]);

  // Only the handle and the placements someone chose to show ever leave the server: never
  // their name, e-mail or birth details, and never anyone's user id but your own.
  const messages = (rows ?? []).reverse().filter((r) => !hidden.has(r.author_id as string)).map((r) => {
    const a = (Array.isArray(r.author) ? r.author[0] : r.author) as { handle: string; sign: string | null; placements: Placement[] | null };
    return { id: r.id as number, handle: a.handle, sign: a.sign, placements: a.placements ?? [], body: r.body as string, at: r.created_at as string, mine: r.author_id === user.id };
  });
  // The newest id here, so the poll cursor moves past messages we filtered out.
  const cursor = rows?.length ? Math.max(...rows.map((r) => r.id as number)) : after;
  return json({
    ...base, me: meOf(me), left, locked: false, messages, cursor, online: online ?? 0,
    blocked: (blockedRows ?? []).map((b) => b.handle), dms,
  });
}

/**
 * Enter the chat for the first time, or change your handle and placements.
 * The first time needs the house rules and 18+ confirmed.
 */
export async function POST(req: Request) {
  const s = await session();
  if ('error' in s) return s.error;
  const { admin, user } = s;
  const body = await req.json().catch(() => null) as { handle?: unknown; placements?: unknown; rules?: unknown; adult?: unknown } | null;
  const handle = typeof body?.handle === 'string' ? body.handle.trim() : '';
  if (!HANDLE_RE.test(handle)) return json({ error: 'handle' }, 400);
  const placements = cleanPlacements(body?.placements ?? []);
  if (!placements) return json({ error: 'placements' }, 400);
  // The old single "sign" stays the sun sign, for anything that still reads it.
  const sign = placements.find((x) => x.p === 'sun')?.s ?? null;

  const { data: existing } = await admin.from('lounge_members').select('user_id,banned_at').eq('user_id', user.id).maybeSingle();
  if (existing?.banned_at) return json({ error: 'banned' }, 403);
  if (!existing && (body?.rules !== true || body?.adult !== true)) return json({ error: 'rules' }, 400);

  const row = { handle, sign, placements };
  const { error } = existing
    ? await admin.from('lounge_members').update(row).eq('user_id', user.id)
    : await admin.from('lounge_members').insert({ user_id: user.id, ...row });
  if (error) return json({ error: error.code === '23505' ? 'taken' : 'save' }, error.code === '23505' ? 409 : 500);
  return json({ ok: true });
}
