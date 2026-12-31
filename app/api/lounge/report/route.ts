import { supabaseServer } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { REPORTS_TO_HIDE, REPORT_REASONS, maySee, mailReport, type ReportReason } from '../../../../lib/lounge';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Report a message. After REPORTS_TO_HIDE different people report it, it is hidden for everyone. */
export async function POST(req: Request) {
  const admin = supabaseAdmin();
  if (!admin) return json({ error: 'unavailable' }, 503);
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: 'signin' }, 401);

  const body = await req.json().catch(() => null) as { id?: unknown; reason?: unknown } | null;
  const id = Number(body?.id);
  const reason = body?.reason as ReportReason;
  if (!Number.isInteger(id) || id <= 0 || !REPORT_REASONS.includes(reason)) return json({ error: 'input' }, 400);

  const [{ data: reporter }, { data: msg }] = await Promise.all([
    admin.from('lounge_members').select('user_id').eq('user_id', user.id).maybeSingle(),
    admin.from('lounge_messages').select('id,room,dm_id,group_id,body,author_id,hidden_at,author:lounge_members!inner(handle)').eq('id', id).maybeSingle(),
  ]);
  if (!reporter || !msg) return json({ error: 'input' }, 400);
  if (msg.author_id === user.id) return json({ ok: true });
  // A private or circle message can only be reported by people in that chat.
  const isDm = msg.dm_id !== null;
  const isCircle = msg.group_id !== null;
  if (!(await maySee(admin, user.id, { dm_id: msg.dm_id as number | null, group_id: msg.group_id as number | null }))) return json({ error: 'input' }, 400);

  const { error } = await admin.from('lounge_reports').insert({ message_id: id, reporter_id: user.id, reason });
  if (error && error.code !== '23505') return json({ error: 'save' }, 500);
  if (error) return json({ ok: true }); // already reported by this person

  const { count } = await admin.from('lounge_reports').select('reporter_id', { count: 'exact', head: true }).eq('message_id', id);
  const reports = count ?? 1;
  // Hide at once when someone may be a minor or in a private chat (only two people);
  // in a small circle after two reports; elsewhere after enough reports.
  const hide = !msg.hidden_at && (reports >= (isCircle ? 2 : REPORTS_TO_HIDE) || reason === 'minor' || isDm);
  if (hide) await admin.from('lounge_messages').update({ hidden_at: new Date().toISOString(), hidden_reason: 'reports' }).eq('id', id);
  const author = (Array.isArray(msg.author) ? msg.author[0] : msg.author) as { handle: string };
  await mailReport({ messageId: id, room: msg.room as string, handle: author.handle, body: msg.body as string, reason, reports, hidden: hide });
  return json({ ok: true, hidden: hide });
}
