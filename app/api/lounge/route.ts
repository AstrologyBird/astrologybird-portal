import { supabaseServer } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { FREE_MINUTES, FREE_RESET, HANDLE_RE, ONLINE_WINDOW_S, ROOMS, blockedIds, isRoom, isSign, loungeContext, tick } from '../../../lib/lounge';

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

/**
 * Polled by the room every few seconds while the tab is visible.
 * ?room=awake&after=123 returns messages newer than 123 (or the last page).
 * Each poll also counts the free minutes of non-members.
 */
export async function GET(req: Request) {
  const s = await session();
  if ('error' in s) return s.error;
  const { sb, admin, user } = s;
  const url = new URL(req.url);
  const room = url.searchParams.get('room');
  const after = Number(url.searchParams.get('after') ?? 0) || 0;

  const { me, member } = await loungeContext(sb, admin, user.id);
  const base = { member, freeMinutes: FREE_MINUTES, freeReset: FREE_RESET, rooms: ROOMS };
  if (!me) return json({ ...base, me: null });
  if (me.banned_at) return json({ ...base, me: { handle: me.handle, sign: me.sign }, banned: true });
  if (!isRoom(room)) return json({ error: 'room' }, 400);

  const left = await tick(admin, me, room, member);
  const meOut = { handle: me.handle, sign: me.sign };
  if (left === 0) return json({ ...base, me: meOut, left: 0, locked: true, messages: [] });

  const { hidden, mine } = await blockedIds(admin, user.id);
  let q = admin.from('lounge_messages')
    .select('id,author_id,body,created_at,author:lounge_members!inner(handle,sign)')
    .eq('room', room).is('hidden_at', null).order('id', { ascending: false }).limit(PAGE);
  if (after > 0) q = q.gt('id', after);
  const since = new Date(Date.now() - ONLINE_WINDOW_S * 1000).toISOString();
  const [{ data: rows }, { count: online }, { data: blockedRows }] = await Promise.all([
    q,
    admin.from('lounge_members').select('user_id', { count: 'exact', head: true }).gte('last_seen_at', since).is('banned_at', null),
    mine.length ? admin.from('lounge_members').select('user_id,handle').in('user_id', mine) : Promise.resolve({ data: [] as { user_id: string; handle: string }[] }),
  ]);

  // Only the handle and the sign someone chose to show ever leave the server: never
  // their name, e-mail or birth details, and never anyone's user id but your own.
  const messages = (rows ?? []).reverse().filter((r) => !hidden.has(r.author_id as string)).map((r) => {
    const a = (Array.isArray(r.author) ? r.author[0] : r.author) as { handle: string; sign: string | null };
    return { id: r.id as number, handle: a.handle, sign: a.sign, body: r.body as string, at: r.created_at as string, mine: r.author_id === user.id };
  });
  // The newest id in the room, so the poll cursor moves past messages we filtered out.
  const cursor = rows?.length ? Math.max(...rows.map((r) => r.id as number)) : after;
  return json({
    ...base, me: meOut, left, locked: false, messages, cursor, online: online ?? 0,
    blocked: (blockedRows ?? []).map((b) => b.handle),
  });
}

/** Enter the room for the first time (or change handle/sign): needs the house rules and 18+ confirmed. */
export async function POST(req: Request) {
  const s = await session();
  if ('error' in s) return s.error;
  const { admin, user } = s;
  const body = await req.json().catch(() => null) as { handle?: unknown; sign?: unknown; rules?: unknown; adult?: unknown } | null;
  const handle = typeof body?.handle === 'string' ? body.handle.trim() : '';
  if (!HANDLE_RE.test(handle)) return json({ error: 'handle' }, 400);
  const sign = body?.sign === null || body?.sign === '' ? null : body?.sign;
  if (sign !== null && !isSign(sign)) return json({ error: 'sign' }, 400);

  const { data: existing } = await admin.from('lounge_members').select('user_id,banned_at').eq('user_id', user.id).maybeSingle();
  if (existing?.banned_at) return json({ error: 'banned' }, 403);
  if (!existing && (body?.rules !== true || body?.adult !== true)) return json({ error: 'rules' }, 400);

  const { error } = existing
    ? await admin.from('lounge_members').update({ handle, sign }).eq('user_id', user.id)
    : await admin.from('lounge_members').insert({ user_id: user.id, handle, sign });
  if (error) return json({ error: error.code === '23505' ? 'taken' : 'save' }, error.code === '23505' ? 409 : 500);
  return json({ ok: true });
}
