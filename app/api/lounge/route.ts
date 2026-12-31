import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import {
  FREE_MINUTES, FREE_RESET, HANDLE_RE, ONLINE_WINDOW_S, ROOMS, blockedIds, cleanPlacements, loungeContext,
  matchesFor, otherOf, requestOpen, resolveTarget, skyGroups, tick, DM_COLUMNS, type DmRow, type LoungeMember, type Placement,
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

const meOf = (m: LoungeMember) => ({ handle: m.handle, sign: m.sign, placements: m.placements ?? [], dmEmail: m.dm_email !== false });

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

/** Everyone this person has a private chat or request with, in any state. */
async function dmPartners(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data } = await admin.from('lounge_dms').select('a_id,b_id').or(`a_id.eq.${userId},b_id.eq.${userId}`).limit(500);
  return (data ?? []).map((d) => otherOf(d as { a_id: string; b_id: string }, userId));
}

/**
 * The circles someone is in or invited to, with the handles of the people in them.
 * Never with people they blocked; a circle that only has blocked people left still shows.
 */
async function groupList(admin: SupabaseClient, userId: string, hidden: Set<string>) {
  const { data: mine } = await admin.from('lounge_group_members').select('group_id,status,read_at,invited_by').eq('user_id', userId).limit(50);
  if (!mine?.length) return [];
  const ids = mine.map((m) => m.group_id as number);
  const [{ data: groups }, { data: people }, { data: last }] = await Promise.all([
    admin.from('lounge_groups').select('id,name,created_by,closed_at').in('id', ids).is('closed_at', null),
    admin.from('lounge_group_members').select('group_id,user_id,status,member:lounge_members!inner(handle,banned_at)').in('group_id', ids),
    admin.from('lounge_messages').select('group_id,author_id,created_at').in('group_id', ids).is('hidden_at', null).order('id', { ascending: false }).limit(200),
  ]);
  return (groups ?? []).map((g) => {
    const me = mine.find((m) => m.group_id === g.id)!;
    const members = (people ?? []).filter((x) => x.group_id === g.id && !hidden.has(x.user_id as string)).flatMap((x) => {
      const m = (Array.isArray(x.member) ? x.member[0] : x.member) as { handle: string; banned_at: string | null };
      return m.banned_at ? [] : [{ handle: m.handle, joined: x.status === 'joined', you: x.user_id === userId }];
    });
    const newest = (last ?? []).find((x) => x.group_id === g.id && x.author_id !== userId && !hidden.has(x.author_id as string));
    return {
      id: g.id as number, name: g.name as string, owner: g.created_by === userId, members,
      status: me.status === 'joined' ? 'joined' : 'invited',
      unread: me.status === 'joined' && !!newest && (!me.read_at || me.read_at < newest.created_at),
    };
  });
}

/**
 * Polled by the chat every few seconds while the tab is visible.
 * ?room=awake, ?dm=7, ?group=3 or ?sky=venus-scorpio, plus &after=123 for messages newer
 * than 123 (or the last page). Each poll also counts the free minutes of non-members and
 * returns the private chats and circles; the first poll of a view also returns the sky groups.
 */
export async function GET(req: Request) {
  const s = await session();
  if ('error' in s) return s.error;
  const { sb, admin, user } = s;
  const url = new URL(req.url);
  const q = Object.fromEntries(['room', 'dm', 'group', 'sky'].map((k) => [k, url.searchParams.get(k) ?? undefined]));
  const after = Number(url.searchParams.get('after') ?? 0) || 0;

  const { me, member } = await loungeContext(sb, admin, user.id);
  const base = { member, freeMinutes: FREE_MINUTES, freeReset: FREE_RESET, rooms: ROOMS };
  if (!me) return json({ ...base, me: null });
  if (me.banned_at) return json({ ...base, me: meOf(me), banned: true });

  const { hidden, mine } = await blockedIds(admin, user.id);
  const target = await resolveTarget(admin, user.id, me, hidden, q);
  if (target === 'bad') return json({ error: 'room' }, 400);
  if (!target) {
    const [dms, groups] = await Promise.all([dmList(admin, user.id, hidden), groupList(admin, user.id, hidden)]);
    return json({ ...base, me: meOf(me), gone: true, dms, groups });
  }

  const left = await tick(admin, me, target.kind === 'room' ? target.room : target.kind, member);
  if (left === 0) return json({ ...base, me: meOf(me), left: 0, locked: true, messages: [], dms: [], groups: [] });

  let mq = admin.from('lounge_messages')
    .select('id,author_id,body,created_at,author:lounge_members!inner(handle,sign,placements)')
    .is('hidden_at', null).order('id', { ascending: false }).limit(PAGE);
  mq = target.kind === 'dm' ? mq.eq('dm_id', target.dm.id) : target.kind === 'group' ? mq.eq('group_id', target.group.id)
    : target.kind === 'sky' ? mq.eq('sky', target.key) : mq.eq('room', target.room);
  if (after > 0) mq = mq.gt('id', after);
  const now = new Date().toISOString();
  const since = new Date(Date.now() - ONLINE_WINDOW_S * 1000).toISOString();
  const [{ data: rows }, { count: online }, { data: blockedRows }, dms, groups, sky] = await Promise.all([
    mq,
    admin.from('lounge_members').select('user_id', { count: 'exact', head: true }).gte('last_seen_at', since).is('banned_at', null),
    mine.length ? admin.from('lounge_members').select('user_id,handle').in('user_id', mine) : Promise.resolve({ data: [] as { user_id: string; handle: string }[] }),
    dmList(admin, user.id, hidden),
    groupList(admin, user.id, hidden),
    after === 0 ? skyGroups(admin, me.placements ?? []) : Promise.resolve(undefined),
    target.kind === 'dm' ? admin.from('lounge_dms').update(target.dm.a_id === user.id ? { a_read_at: now } : { b_read_at: now }).eq('id', target.dm.id) : null,
    target.kind === 'group' ? admin.from('lounge_group_members').update({ read_at: now }).eq('group_id', target.group.id).eq('user_id', user.id) : null,
  ]);

  // Suggestions on the first poll of a room: not people you already talk with privately.
  const matches = after === 0 && target.kind === 'room'
    ? await matchesFor(admin, user.id, me.placements ?? [], new Set([...hidden, ...(await dmPartners(admin, user.id))]))
    : undefined;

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
    blocked: (blockedRows ?? []).map((b) => b.handle), dms, groups, ...(sky ? { sky } : {}), ...(matches ? { matches } : {}),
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
  const body = await req.json().catch(() => null) as { handle?: unknown; placements?: unknown; dmEmail?: unknown; rules?: unknown; adult?: unknown } | null;
  const handle = typeof body?.handle === 'string' ? body.handle.trim() : '';
  if (!HANDLE_RE.test(handle)) return json({ error: 'handle' }, 400);
  const placements = cleanPlacements(body?.placements ?? []);
  if (!placements) return json({ error: 'placements' }, 400);
  // The old single "sign" stays the sun sign, for anything that still reads it.
  const sign = placements.find((x) => x.p === 'sun')?.s ?? null;

  const { data: existing } = await admin.from('lounge_members').select('user_id,banned_at').eq('user_id', user.id).maybeSingle();
  if (existing?.banned_at) return json({ error: 'banned' }, 403);
  if (!existing && (body?.rules !== true || body?.adult !== true)) return json({ error: 'rules' }, 400);

  const row = { handle, sign, placements, ...(typeof body?.dmEmail === 'boolean' ? { dm_email: body.dmEmail } : {}) };
  const { error } = existing
    ? await admin.from('lounge_members').update(row).eq('user_id', user.id)
    : await admin.from('lounge_members').insert({ user_id: user.id, ...row });
  if (error) return json({ error: error.code === '23505' ? 'taken' : 'save' }, error.code === '23505' ? 409 : 500);
  return json({ ok: true });
}
