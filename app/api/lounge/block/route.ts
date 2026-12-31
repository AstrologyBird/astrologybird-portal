import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { maySee } from '../../../../lib/lounge';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * Block or unblock someone. The browser only knows handles and message ids, never
 * user ids: block by the id of one of their messages, unblock by handle.
 * Body: { messageId } or { handle } to block, { handle, unblock: true } to unblock.
 */
export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return json({ error: 'unavailable' }, 503);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: 'signin' }, 401);
  const body = await req.json().catch(() => null) as { messageId?: unknown; handle?: unknown; unblock?: unknown } | null;

  if (body?.unblock === true) {
    if (typeof body.handle !== 'string') return json({ error: 'input' }, 400);
    const { data: other } = await admin.from('lounge_members').select('user_id').ilike('handle', body.handle.replace(/[%_\\]/g, '\\$&')).maybeSingle();
    if (other) await admin.from('lounge_blocks').delete().eq('blocker_id', user.id).eq('blocked_id', other.user_id);
    return json({ ok: true });
  }

  // Block by handle, e.g. from a private chat where they have not written yet.
  if (typeof body?.handle === 'string' && body.messageId === undefined) {
    const { data: other } = await admin.from('lounge_members').select('user_id').ilike('handle', body.handle.replace(/[%_\\]/g, '\\$&')).maybeSingle();
    if (!other || other.user_id === user.id) return json({ error: 'input' }, 400);
    const { error } = await admin.from('lounge_blocks').upsert({ blocker_id: user.id, blocked_id: other.user_id }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true });
    return error ? json({ error: 'save' }, 500) : json({ ok: true });
  }

  const id = Number(body?.messageId);
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'input' }, 400);
  const { data: msg } = await admin.from('lounge_messages').select('author_id,dm_id,group_id').eq('id', id).maybeSingle();
  if (!msg || msg.author_id === user.id) return json({ error: 'input' }, 400);
  if (!(await maySee(admin, user.id, { dm_id: msg.dm_id as number | null, group_id: msg.group_id as number | null }))) return json({ error: 'input' }, 400);
  const { error } = await admin.from('lounge_blocks').upsert({ blocker_id: user.id, blocked_id: msg.author_id }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true });
  return error ? json({ error: 'save' }, 500) : json({ ok: true });
}
