import type { SupabaseClient } from '@supabase/supabase-js';
import { isMember } from './membership';
import { SIGNS } from './glyphs';
import type { Chart, SignKey } from './chart-types';
import { cleanPlacements, type Placement, type PlacementPoint } from './lounge-shared';

/** The rooms of the club chat. Names and lines live in the dictionary (t.lounge.rooms). */
export const ROOMS = ['awake', 'love', 'shadow', 'charts'] as const;
export type Room = (typeof ROOMS)[number];
export const isRoom = (x: unknown): x is Room => typeof x === 'string' && (ROOMS as readonly string[]).includes(x);

/**
 * Free accounts get this many minutes in the room. With LOUNGE_FREE_RESET=daily the
 * minutes come back every day (UTC); by default they are given once per account.
 */
export const FREE_MINUTES = Math.max(0, Number(process.env.LOUNGE_FREE_MINUTES ?? 10) || 0);
export const FREE_RESET: 'once' | 'daily' = process.env.LOUNGE_FREE_RESET === 'daily' ? 'daily' : 'once';
export const FREE_SECONDS = FREE_MINUTES * 60;

/** The page polls every few seconds while visible. A gap longer than this means the person was away. */
export const POLL_MS = 4000;
const MAX_COUNTED_GAP_S = 20;
export const ONLINE_WINDOW_S = 120;

export const MAX_BODY = 500;
export const REPORTS_TO_HIDE = 3;
export const REPORT_REASONS = ['harassment', 'sexual', 'spam', 'scam', 'minor', 'selfharm', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const HANDLE_RE = /^[A-Za-z0-9_.-]{3,20}$/;
export const isSign = (x: unknown): x is SignKey => typeof x === 'string' && (SIGNS as string[]).includes(x);

export { PLACEMENT_POINTS, MAX_PLACEMENTS, cleanPlacements, type Placement, type PlacementPoint } from './lounge-shared';

/** What "fill from my chart" suggests: the personal points, plus the ascendant when the birth time is known. */
export function placementsFromChart(chart: Chart): Placement[] {
  const want: PlacementPoint[] = ['sun', 'moon', 'mercury', 'venus', 'mars'];
  const out: Placement[] = [];
  for (const key of want) {
    const pos = chart.points.find((x) => x.key === key);
    if (pos && !(key === 'moon' && chart.moonSignUncertain)) out.push({ p: key, s: pos.sign });
  }
  if (chart.timeKnown && chart.angles) out.push({ p: 'asc', s: chart.angles.asc.sign });
  return cleanPlacements(out) ?? [];
}

export interface LoungeMember {
  user_id: string; handle: string; sign: SignKey | null; placements: Placement[]; dm_email: boolean; free_seconds_used: number; free_period: string | null;
  last_seen_at: string | null; banned_at: string | null;
}

/** How long a request for a private chat waits for an answer, and how many someone may send a day. */
export const DM_REQUEST_DAYS = 7;
export const DM_REQUESTS_PER_DAY = 5;

export interface DmRow {
  id: number; a_id: string; b_id: string; requested_by: string; status: 'pending' | 'accepted' | 'declined';
  created_at: string; last_at: string | null; last_by: string | null; a_read_at: string | null; b_read_at: string | null;
}
export const DM_COLUMNS = 'id,a_id,b_id,requested_by,status,created_at,last_at,last_by,a_read_at,b_read_at';
export const pair = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);
export const otherOf = (d: Pick<DmRow, 'a_id' | 'b_id'>, me: string) => (d.a_id === me ? d.b_id : d.a_id);
export const requestOpen = (d: Pick<DmRow, 'status' | 'created_at'>) =>
  d.status === 'pending' && Date.now() - new Date(d.created_at).getTime() < DM_REQUEST_DAYS * 86_400_000;

/** The private chat with this id, only when the person is one of its two people. */
export async function dmFor(admin: SupabaseClient, userId: string, id: number): Promise<DmRow | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const { data } = await admin.from('lounge_dms').select(DM_COLUMNS).eq('id', id).maybeSingle<DmRow>();
  return data && (data.a_id === userId || data.b_id === userId) ? data : null;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Seconds used in the current free period (resets per day when FREE_RESET is daily). */
export function usedSeconds(m: Pick<LoungeMember, 'free_seconds_used' | 'free_period'>): number {
  if (FREE_RESET === 'daily' && m.free_period !== today()) return 0;
  return m.free_seconds_used;
}

/**
 * Counts the time since the last poll (if the person was here a moment ago) and
 * returns how many free seconds are left. Members are not counted: null means no limit.
 */
export async function tick(admin: SupabaseClient, m: LoungeMember, room: Room | 'dm' | 'group' | 'sky', member: boolean): Promise<number | null> {
  const now = new Date();
  const gap = m.last_seen_at ? (now.getTime() - new Date(m.last_seen_at).getTime()) / 1000 : Infinity;
  const add = member || gap > MAX_COUNTED_GAP_S ? 0 : Math.max(0, Math.round(gap));
  const used = usedSeconds(m) + add;
  const patch: Record<string, unknown> = { last_seen_at: now.toISOString(), last_room: room };
  if (!member) { patch.free_seconds_used = used; patch.free_period = today(); }
  await admin.from('lounge_members').update(patch).eq('user_id', m.user_id);
  return member ? null : Math.max(0, FREE_SECONDS - used);
}

/** Everyone this person blocked or was blocked by: they never see each other. */
export async function blockedIds(admin: SupabaseClient, userId: string): Promise<{ hidden: Set<string>; mine: string[] }> {
  const [{ data: out }, { data: inc }] = await Promise.all([
    admin.from('lounge_blocks').select('blocked_id').eq('blocker_id', userId),
    admin.from('lounge_blocks').select('blocker_id').eq('blocked_id', userId),
  ]);
  const mine = (out ?? []).map((r) => r.blocked_id as string);
  return { hidden: new Set([...mine, ...(inc ?? []).map((r) => r.blocker_id as string)]), mine };
}

/**
 * Messages may not carry links, e-mail addresses, phone numbers or social handles:
 * strangers meet here at night, so moving someone off the platform is the first step
 * of most scams and of grooming. Returns the reason or null when the text is fine.
 */
export function bodyProblem(body: string): 'length' | 'contact' | null {
  if (!body || body.length > MAX_BODY) return 'length';
  const s = body.toLowerCase();
  if (/(https?:\/\/|www\.)/.test(s)) return 'contact';
  if (/\b[a-z0-9-]+\.(com|nl|net|org|io|me|app|ly|gg|co|be|de|info|link|to|tv|xyz|site|online|shop)\b/.test(s)) return 'contact';
  if (/[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9-]+\s*(\.|dot)\s*[a-z]{2,}/.test(s)) return 'contact';
  if ((s.replace(/[^0-9]/g, '').length >= 9) && /(\+|00)?\d[\d\s().-]{7,}\d/.test(s)) return 'contact';
  if (/(^|\s)@[a-z0-9_.]{3,}/.test(s)) return 'contact';
  if (/\b(whats\s?app|telegram|snap(chat)?|insta(gram)?|tiktok|kik|signal|discord|onlyfans|cash\s?app|paypal|tikkie|venmo)\b/.test(s)) return 'contact';
  return null;
}

/** The signed-in person's room record plus whether they are a member. */
export async function loungeContext(sb: SupabaseClient, admin: SupabaseClient, userId: string) {
  const [{ data }, member] = await Promise.all([
    admin.from('lounge_members').select('user_id,handle,sign,placements,dm_email,free_seconds_used,free_period,last_seen_at,banned_at').eq('user_id', userId).maybeSingle<LoungeMember>(),
    isMember(sb, userId),
  ]);
  return { me: data ?? null, member };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Lets AstrologyBird know about a report. Best effort: the report is saved either way. */
export async function mailReport(r: { messageId: number; room: string; handle: string; body: string; reason: string; reports: number; hidden: boolean }) {
  if (!process.env.RESEND_API_KEY) return;
  const to = (process.env.LOUNGE_REPORTS_TO || 'info@astrologybird.com').split(',').map((s) => s.trim()).filter(Boolean);
  const subject = `${r.hidden ? 'Hidden after reports' : 'Report'} in the Night Owls chat: ${r.reason}`;
  const text = `Message ${r.messageId} in room "${r.room}" by ${r.handle}\nReason: ${r.reason}\nReports so far: ${r.reports}${r.hidden ? ' (now hidden)' : ''}\n\n${r.body}\n\nTo keep someone out: set banned_at on their row in the lounge_members table in Supabase.`;
  const html = `<p>Message ${r.messageId} in room <b>${esc(r.room)}</b> by <b>${esc(r.handle)}</b><br>Reason: ${esc(r.reason)}<br>Reports so far: ${r.reports}${r.hidden ? ' (now hidden)' : ''}</p><blockquote style="white-space:pre-wrap">${esc(r.body)}</blockquote><p style="color:#666">To keep someone out: set <code>banned_at</code> on their row in the <code>lounge_members</code> table in Supabase.</p>`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.FORM_FROM || 'AstrologyBird <info@astrologybird.com>', to, subject, html, text }),
    });
    if (!res.ok) console.error('lounge report mail failed', res.status);
  } catch (err) {
    console.error('lounge report mail failed', err);
  }
}

/* ---------- Subgroups: sky groups per placement, and circles people make themselves ---------- */

export const GROUP_MAX_PEOPLE = 12;
export const GROUPS_PER_PERSON = 3;
/** A sky group needs at least this many people with the placement before it is listed. */
export const SKY_MIN_PEOPLE = 2;

export const skyKey = (x: Placement) => `${x.p}-${x.s}`;
export function parseSky(key: unknown): Placement | null {
  if (typeof key !== 'string') return null;
  const [p, s, extra] = key.split('-');
  if (extra !== undefined) return null;
  return cleanPlacements([{ p, s }])?.[0] ?? null;
}

export interface GroupRow { id: number; name: string; created_by: string; created_at: string; closed_at: string | null }

/** The circle with this id, only when the person has joined it and it is still open. */
export async function groupFor(admin: SupabaseClient, userId: string, id: number): Promise<GroupRow | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const [{ data: g }, { data: m }] = await Promise.all([
    admin.from('lounge_groups').select('id,name,created_by,created_at,closed_at').eq('id', id).maybeSingle<GroupRow>(),
    admin.from('lounge_group_members').select('status').eq('group_id', id).eq('user_id', userId).maybeSingle(),
  ]);
  return g && !g.closed_at && m?.status === 'joined' ? g : null;
}

/**
 * The sky groups this person is in: one per placement they show, listed only when at least
 * SKY_MIN_PEOPLE people (not banned) show the same placement. Counted in one pass over the
 * members, which is fine while the club is small.
 */
export async function skyGroups(admin: SupabaseClient, mine: Placement[]): Promise<{ key: string; p: PlacementPoint; s: SignKey; people: number }[]> {
  if (!mine.length) return [];
  const { data } = await admin.from('lounge_members').select('placements').is('banned_at', null).neq('placements', '[]').limit(5000);
  const count = new Map<string, number>();
  for (const r of data ?? []) for (const x of (r.placements ?? []) as Placement[]) count.set(skyKey(x), (count.get(skyKey(x)) ?? 0) + 1);
  return mine.map((x) => ({ key: skyKey(x), p: x.p, s: x.s, people: count.get(skyKey(x)) ?? 0 })).filter((g) => g.people >= SKY_MIN_PEOPLE);
}

/** Where a message goes or a poll reads from: a room, a private chat, a circle or a sky group. */
export type Target =
  | { kind: 'room'; room: Room }
  | { kind: 'dm'; dm: DmRow }
  | { kind: 'group'; group: GroupRow }
  | { kind: 'sky'; key: string };

/**
 * Checks that the person may read and write here. Returns null for a private chat that is
 * not accepted or with someone blocked, a circle they are not in, or a sky group whose
 * placement they do not show.
 */
export async function resolveTarget(
  admin: SupabaseClient, userId: string, me: Pick<LoungeMember, 'placements'>, hidden: Set<string>,
  q: { room?: unknown; dm?: unknown; group?: unknown; sky?: unknown },
): Promise<Target | 'bad' | null> {
  if (q.dm) {
    const dm = await dmFor(admin, userId, Number(q.dm));
    return dm && dm.status === 'accepted' && !hidden.has(otherOf(dm, userId)) ? { kind: 'dm', dm } : null;
  }
  if (q.group) {
    const group = await groupFor(admin, userId, Number(q.group));
    return group ? { kind: 'group', group } : null;
  }
  if (q.sky) {
    const x = parseSky(q.sky);
    return x && (me.placements ?? []).some((m) => m.p === x.p && m.s === x.s) ? { kind: 'sky', key: skyKey(x) } : null;
  }
  return isRoom(q.room) ? { kind: 'room', room: q.room } : 'bad';
}

/** The columns a message gets for its target. */
export const targetColumns = (t: Target) =>
  t.kind === 'room' ? { room: t.room } : t.kind === 'dm' ? { room: 'dm', dm_id: t.dm.id }
    : t.kind === 'group' ? { room: 'group', group_id: t.group.id } : { room: 'sky', sky: t.key };

/** Whether this person may see a message: private chats and circles only for their own people. */
export async function maySee(admin: SupabaseClient, userId: string, msg: { dm_id: number | null; group_id: number | null }): Promise<boolean> {
  if (msg.dm_id !== null) return Boolean(await dmFor(admin, userId, msg.dm_id));
  if (msg.group_id !== null) return Boolean(await groupFor(admin, userId, msg.group_id));
  return true;
}

/* ---------- People whose chart clicks with yours ---------- */

const ELEMENT = (s: SignKey) => ['fire', 'earth', 'air', 'water'][(SIGNS as string[]).indexOf(s) % 4];
const FRIENDLY: Record<string, string> = { fire: 'air', air: 'fire', earth: 'water', water: 'earth' };
const PERSONAL: PlacementPoint[] = ['sun', 'moon', 'venus', 'mars', 'asc'];

/**
 * Up to three people who were in the club in the last 30 days and whose shown placements
 * click with yours: the same placement counts most, then personal points in the same or a
 * friendly element. Only uses what people chose to show; never anyone blocked or already
 * in a private chat with you.
 */
export async function matchesFor(admin: SupabaseClient, userId: string, mine: Placement[], skip: Set<string>) {
  if (!mine.length) return [];
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data } = await admin.from('lounge_members').select('user_id,handle,placements')
    .is('banned_at', null).gte('last_seen_at', since).neq('placements', '[]').neq('user_id', userId).limit(2000);
  const by = new Map(mine.map((x) => [x.p, x.s]));
  return (data ?? []).filter((r) => !skip.has(r.user_id as string)).map((r) => {
    const theirs = (r.placements ?? []) as Placement[];
    const shared = theirs.filter((x) => by.get(x.p) === x.s);
    let score = shared.length * 3;
    for (const p of PERSONAL) {
      const a = by.get(p); const b = theirs.find((x) => x.p === p)?.s;
      if (!a || !b || a === b) continue;
      if (ELEMENT(a) === ELEMENT(b)) score += 1; else if (FRIENDLY[ELEMENT(a)] === ELEMENT(b)) score += 0.5;
    }
    return { handle: r.handle as string, placements: theirs, shared, score };
  }).filter((m) => m.score >= 2).sort((a, b) => b.score - a.score).slice(0, 3)
    .map(({ handle, placements, shared }) => ({ handle, placements, shared }));
}
